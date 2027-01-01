package com.financetracker.migration;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import javax.sql.DataSource;
import com.mongodb.ConnectionString;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoDatabase;
import org.bson.Document;
import org.flywaydb.core.Flyway;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import static com.mongodb.client.model.Filters.eq;
import static com.mongodb.client.model.Projections.include;
import static com.mongodb.client.model.Sorts.ascending;

/** Offline cutover only. The source must be frozen and the privacy cleanup complete. */
public final class LegacyMigration {
    private final JdbcClient db;
    private final TransactionTemplate transaction;

    LegacyMigration(DataSource target, PlatformTransactionManager tx) {
        db = JdbcClient.create(target);
        transaction = new TransactionTemplate(tx);
    }

    public static void run() {
        try {
            var source = new ConnectionString(required("LEGACY_MONGO_URI"));
            if (source.getDatabase() == null) throw new IllegalArgumentException();
            var target = new DriverManagerDataSource(required("SPRING_DATASOURCE_URL"),
                    required("SPRING_DATASOURCE_USERNAME"), required("SPRING_DATASOURCE_PASSWORD"));
            Flyway.configure().dataSource(target).load().migrate();
            try (var client = MongoClients.create(source)) {
                var counts = new LegacyMigration(target, new DataSourceTransactionManager(target)).copy(client.getDatabase(source.getDatabase()));
                System.out.println("Reconciled " + counts + ". Dates use UTC. Opening balances reconstructed from current balances.");
            }
        } catch (RuntimeException failure) {
            // Driver diagnostics can include credentials or financial data.
            throw new IllegalStateException("Migration stopped. Check connectivity, aliases, units, identifiers and source consistency.");
        }
    }

    private static String required(String name) {
        var value = System.getenv(name);
        if (value == null || value.isBlank()) throw new IllegalArgumentException("Missing " + name);
        return value;
    }

    record Counts(long users, long transactions, long budgets) {}

    Counts copy(MongoDatabase mongo) {
        return transaction.execute(status -> {
            db.sql("SELECT pg_advisory_xact_lock(18965245)").query((row, n) -> true).single();
            long users = 0, entries = 0, budgets = 0;
            var rows = mongo.getCollection("users").find().projection(include("email", "password", "isEmailVerified",
                    "currency", "bankAccounts", "creditCards"));
            for (var user : rows) {
                var filter = eq("userId", user.getObjectId("_id"));
                var history = mongo.getCollection("transactions").find(filter)
                        .projection(include("accountType", "accountId", "name", "date", "amount", "type", "category", "tags"))
                        .sort(ascending("_id")).into(new ArrayList<>());
                var limits = mongo.getCollection("budgets").find(filter).sort(ascending("_id")).into(new ArrayList<>());
                migrate(user, history, limits);
                users++;
                entries += history.size();
                budgets += limits.size();
            }
            if (entries != mongo.getCollection("transactions").countDocuments()
                    || budgets != mongo.getCollection("budgets").countDocuments()
                    || users != mongo.getCollection("users").countDocuments()
                    || users != db.sql("SELECT count(*) FROM legacy_import").query(Long.class).single()) {
                throw new IllegalArgumentException("Orphaned data or changed source");
            }
            return new Counts(users, entries, budgets);
        });
    }

    private void migrate(Document user, List<Document> entries, List<Document> budgets) {
        var legacyId = user.getObjectId("_id").toHexString();
        var hash = fingerprint(user, entries, budgets);
        var existing = db.sql("""
                SELECT fingerprint FROM legacy_import JOIN legacy_id USING (ledger_id)
                WHERE kind = 'user' AND old_id = ?
                """).param(legacyId).query(byte[].class).optional();
        if (existing.isPresent()) {
            if (!Arrays.equals(hash, existing.get())) throw new IllegalArgumentException("Changed source");
            return;
        }
        var currency = user.getString("currency").toUpperCase(java.util.Locale.ROOT);
        var password = user.getString("password");
        if (!password.matches("[$]2[ab][$]12[$][./A-Za-z0-9]{53}")) throw new IllegalArgumentException("Unexpected hash");
        var owner = db.sql("""
                INSERT INTO app_user(email, password_hash, verified, currency) VALUES (lower(?), ?, ?, ?) RETURNING id
                """).params(user.getString("email"), password, user.getBoolean("isEmailVerified", false), currency)
                .query(UUID.class).single();
        var ledger = db.sql("INSERT INTO ledger(currency,time_zone) VALUES (?, 'UTC') RETURNING id")
                .param(currency).query(UUID.class).single();
        db.sql("INSERT INTO membership(user_id,ledger_id,role) VALUES (?,?,'OWNER')").params(owner, ledger).update();
        db.sql("INSERT INTO legacy_import(user_id,ledger_id,fingerprint) VALUES (?,?,?)").params(owner, ledger, hash).update();
        db.sql("INSERT INTO legacy_id VALUES ('user',?,?,?)").params(legacyId, owner, ledger).update();
        new LegacyLedger(db, ledger, currency).load(user, entries, budgets);
    }

    private static byte[] fingerprint(Document user, List<Document> entries, List<Document> budgets) {
        try {
            String json = new Document("user", user).append("entries", entries).append("budgets", budgets).toJson();
            return MessageDigest.getInstance("SHA-256").digest(json.getBytes(StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
