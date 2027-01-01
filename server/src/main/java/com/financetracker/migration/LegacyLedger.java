package com.financetracker.migration;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Currency;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.json.JsonMapper;

final class LegacyLedger {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final JdbcClient db;
    private final UUID ledger;
    private final String currency;
    private final int scale;
    private final Map<ObjectId, Account> accounts = new HashMap<>();
    private final Map<LocalDate, Long> monthly = new HashMap<>();

    private record Account(UUID id, String type) {}

    LegacyLedger(JdbcClient db, UUID ledger, String currency) {
        this.db = db;
        this.ledger = ledger;
        this.currency = currency;
        scale = Currency.getInstance(currency).getDefaultFractionDigits();
        if (scale < 0) throw new IllegalArgumentException("Unsupported currency");
    }

    void load(Document user, List<Document> entries, List<Document> budgets) {
        user.getList("bankAccounts", Document.class, List.of()).forEach(a -> account(a, "BANK"));
        user.getList("creditCards", Document.class, List.of()).forEach(a -> account(a, "CARD"));
        entries.forEach(this::entry);
        budgets.forEach(this::budget);
        int count = db.sql("""
                UPDATE account a SET opening_minor = balance_minor - coalesce(
                    (SELECT sum(p.amount_minor) FROM posting p WHERE p.account_id = a.id), 0)
                WHERE ledger_id = ?
                """).param(ledger).update();
        if (count != accounts.size()) throw new IllegalStateException("Account count mismatch");
        var totals = db.sql("""
                SELECT date_trunc('month', t.posted_on)::date, sum(p.amount_minor)
                FROM ledger_transaction t JOIN posting p ON p.transaction_id = t.id
                WHERE t.ledger_id = ? GROUP BY 1
                """).param(ledger).query((r, i) -> Map.entry(r.getObject(1, LocalDate.class), r.getLong(2))).list();
        if (totals.size() != monthly.size() || !monthly.entrySet().containsAll(totals)) {
            throw new IllegalStateException("Monthly mismatch");
        }
    }

    private void account(Document source, String type) {
        String alias = source.getString("alias");
        if (!Set.of("_id", "alias", "lastFour", "balance", "createdAt").containsAll(source.keySet())
                || alias == null || alias.codePoints().filter(Character::isDigit).count() > 4) {
            throw new IllegalArgumentException("Run legacy privacy cleanup first");
        }
        long balance = minor(source, "balance");
        var id = db.sql("""
                INSERT INTO account(ledger_id, alias, last_four, type, currency, opening_minor, balance_minor)
                VALUES (?,?,?,?,?,0,?) RETURNING id
                """).params(ledger, alias, source.getString("lastFour"), type, currency, balance)
                .query(UUID.class).single();
        map("account", source, id);
        accounts.put(source.getObjectId("_id"), new Account(id, type));
    }

    private void entry(Document source) {
        Account account = accounts.get(source.getObjectId("accountId"));
        if (account == null || !(account.type.equals("CARD") ? "creditCard" : "bankAccount")
                .equals(source.getString("accountType"))) {
            throw new IllegalArgumentException("Unknown account");
        }
        long amount = minor(source, "amount");
        if (amount <= 0) throw new IllegalArgumentException("Nonpositive amount");
        long signed = switch (source.getString("type")) {
            case "expense" -> -amount;
            case "income" -> amount;
            default -> throw new IllegalArgumentException("Unknown direction");
        };
        LocalDate date = source.getDate("date").toInstant().atZone(ZoneOffset.UTC).toLocalDate();
        monthly.merge(date.withDayOfMonth(1), signed, Math::addExact);
        var tags = source.getList("tags", String.class, List.of());
        var id = db.sql("""
                INSERT INTO ledger_transaction(ledger_id, currency, posted_on, merchant, notes, tags)
                VALUES (?, ?, ?, ?, '', array(select jsonb_array_elements_text(?::jsonb))) RETURNING id
                """).params(ledger, currency, date, source.getString("name"), JSON.writeValueAsString(tags))
                .query(UUID.class).single();
        db.sql("INSERT INTO posting VALUES (?,?,?,?,?)").params(ledger, id, account.id, currency, signed).update();
        db.sql("INSERT INTO category_line VALUES (?,?,?,?,?)")
                .params(ledger, id, category(source.getString("category")), currency, signed).update();
        map("transaction", source, id);
    }

    private UUID category(String name) {
        return db.sql("""
                INSERT INTO category(ledger_id,name) VALUES (?,?)
                ON CONFLICT (ledger_id,name) DO UPDATE SET name=excluded.name RETURNING id
                """).params(ledger, name).query(UUID.class).single();
    }

    private void budget(Document source) {
        LocalDate month = LocalDate.of(source.getInteger("year"), source.getInteger("month") + 1, 1);
        var id = db.sql("""
                INSERT INTO budget(ledger_id,month,limit_minor,legacy_spent_minor) VALUES (?,?,?,?) RETURNING id
                """).params(ledger, month, minor(source, "totalBudget"), minor(source, "totalSpent")).query(UUID.class).single();
        map("budget", source, id);
        for (var row : source.getList("categories", Document.class, List.of())) {
            var line = db.sql("""
                    INSERT INTO budget(ledger_id,month,category_id,limit_minor,legacy_spent_minor)
                    VALUES (?,?,?,?,?) RETURNING id
                    """).params(ledger, month, category(row.getString("name")), minor(row, "limit"), minor(row, "spent"))
                    .query(UUID.class).single();
            map("budget_category", row, line);
        }
    }

    private void map(String kind, Document source, UUID id) {
        db.sql("INSERT INTO legacy_id(kind,old_id,new_id,ledger_id) VALUES (?,?,?,?)")
                .params(kind, source.getObjectId("_id").toHexString(), id, ledger).update();
    }

    private long minor(Document source, String field) {
        var raw = new BigDecimal(source.get(field, Number.class).toString()).movePointRight(scale);
        var integer = raw.setScale(0, RoundingMode.HALF_EVEN);
        // Tolerate only tiny binary floating-point residues from the prototype.
        if (raw.subtract(integer).abs().compareTo(new BigDecimal("0.0000001")) > 0) {
            throw new IllegalArgumentException("Sub-minor amount");
        }
        return integer.longValueExact();
    }
}
