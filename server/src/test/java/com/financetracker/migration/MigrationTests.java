package com.financetracker.migration;

import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;

import com.financetracker.ledger.LedgerTypes.NewAccount;
import com.financetracker.ledger.LedgerTypes.Rejected;
import com.financetracker.ledger.PostingService;
import com.mongodb.client.MongoClients;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static com.financetracker.migration.MigrationController.*;

@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named = "TEST_MONGO_URI", matches = ".+")
class MigrationTests {
    // Synthetic fixture produced with bcryptjs 3 (the prototype's cost 12).
    private static final String HASH = "$2b$12$yUrgkj3JxtWB9Riv1tuRQetMXic.bCgMpRnVhJPzkbULj2sKXHIUK";
    @Autowired DataSource source;
    @Autowired PlatformTransactionManager tx;
    @Autowired JdbcClient db;
    @Autowired MigrationController review;
    @Autowired PostingService ledger;
    @Autowired UserDetailsService users;
    @Autowired PasswordEncoder encoder;

    private Document user(boolean verified) {
        return new Document("_id", new ObjectId()).append("email", UUID.randomUUID() + "@example.org")
                .append("currency", "usd").append("password", HASH).append("isEmailVerified", verified);
    }

    @Test
    void repeatableImportAndCardSignConfirmation() {
        try (var client = MongoClients.create(System.getenv("TEST_MONGO_URI"))) {
            var mongo = client.getDatabase("test_import_" + UUID.randomUUID().toString().replace("-", ""));
            try {
                var id = new ObjectId();
                var card = new Document("_id", id).append("alias", "Travel").append("balance", 100.20);
                var owner = user(true).append("creditCards", List.of(card));
                var other = user(false);
                mongo.getCollection("users").insertMany(List.of(owner, other));
                mongo.getCollection("transactions").insertOne(new Document("userId", owner.get("_id"))
                        .append("accountId", id).append("accountType", "creditCard").append("amount", 10.20)
                        .append("type", "expense").append("category", "Food").append("name", "Cafe")
                        .append("date", Date.from(Instant.parse("2026-02-10T00:00:00Z"))).append("tags", List.of("meal")));
                mongo.getCollection("budgets").insertOne(new Document("userId", owner.get("_id"))
                        .append("year", 2026).append("month", 1).append("totalBudget", 50).append("totalSpent", 10.20)
                        .append("categories", List.of(new Document("_id", new ObjectId()).append("name", "Food")
                                .append("limit", 30).append("spent", 10.20))));

                var migration = new LegacyMigration(source, tx);
                var counts = new LegacyMigration.Counts(2, 1, 1);
                assertThat(migration.copy(mongo)).isEqualTo(counts);
                String email = owner.getString("email");
                var before = review.status(() -> email);
                assertThat(before.pending()).isTrue();
                assertThat(migration.copy(mongo)).isEqualTo(counts);
                assertThat(review.status(() -> email)).isEqualTo(before);
                assertThat(db.sql("SELECT count(*) FROM legacy_id").query(Long.class).single()).isEqualTo(6L);
                assertThat(db.sql("SELECT limit_minor FROM budget WHERE month = '2026-02-01' AND category_id IS NOT NULL")
                        .query(Long.class).single()).isEqualTo(3000L);
                assertThat(encoder.matches("migration-test-only", users.loadUserByUsername(email).getPassword())).isTrue();
                assertThatThrownBy(() -> users.loadUserByUsername(other.getString("email")))
                        .isInstanceOf(UsernameNotFoundException.class);
                assertThatThrownBy(() -> ledger.open(email, UUID.randomUUID().toString(),
                        new NewAccount("Cash", null, "CASH", "0"))).isInstanceOf(Rejected.class)
                        .hasMessage("CONFIRM_MIGRATION");
                assertThat(ledger.entries(email)).singleElement().satisfies(entry -> {
                    assertThat(entry.amount()).isEqualTo("-10.20");
                    assertThat(entry.tags()).containsExactly("meal");
                });
                assertThatThrownBy(() -> review.confirm(() -> email, new Confirmation("USD", "UTC", List.of())))
                        .isInstanceOf(ResponseStatusException.class);
                var sign = new Confirmation("USD", "Asia/Kolkata", List.of(new Amount(before.accounts().getFirst().id(), "-100.20")));
                review.confirm(() -> email, sign);
                assertThat(review.status(() -> email).pending()).isFalse();
                assertThat(ledger.accounts(email)).singleElement().satisfies(account -> {
                    assertThat(account.opening()).isEqualTo("-90.00");
                    assertThat(account.balance()).isEqualTo("-100.20");
                });
                assertThatThrownBy(() -> review.confirm(() -> email, sign)).isInstanceOf(ResponseStatusException.class);
                mongo.getCollection("transactions").insertOne(new Document("userId", new ObjectId()));
                assertThatThrownBy(() -> migration.copy(mongo)).isInstanceOf(IllegalArgumentException.class);
            } finally {
                mongo.drop();
            }
        }
    }
}
