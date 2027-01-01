package com.financetracker.migration;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.ZoneId;
import java.util.Currency;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/migration")
class MigrationController {
    private final JdbcClient db;

    MigrationController(JdbcClient db) {
        this.db = db;
    }

    record Owner(UUID userId, UUID ledgerId, String currency, String timeZone) {}
    record Account(UUID id, String alias, String type, String balance) {}
    record Status(boolean pending, String currency, String timeZone, List<Account> accounts) {}
    record Amount(UUID id, String balance) {}
    record Confirmation(String currency, String timeZone, List<Amount> accounts) {}

    private Owner owner(Principal user, boolean lock) {
        return db.sql("""
                SELECT u.id AS user_id, l.id AS ledger_id, l.currency, l.time_zone
                FROM app_user u JOIN membership m ON m.user_id = u.id JOIN ledger l ON l.id = m.ledger_id
                WHERE u.email = ? AND u.verified AND m.role = 'OWNER'
                """ + (lock ? " FOR UPDATE OF l, m" : ""))
                .param(user.getName()).query(Owner.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Status details(Owner owner) {
        boolean pending = db.sql("""
                SELECT EXISTS (SELECT 1 FROM legacy_import WHERE user_id = ? AND ledger_id = ? AND confirmed_at IS NULL)
                """).params(owner.userId(), owner.ledgerId()).query(Boolean.class).single();
        int scale = Currency.getInstance(owner.currency()).getDefaultFractionDigits();
        List<Account> accounts = pending ? db.sql("SELECT id, alias, type, balance_minor FROM account WHERE ledger_id = ? ORDER BY id")
                .param(owner.ledgerId()).query((r, n) -> new Account(r.getObject(1, UUID.class), r.getString(2),
                        r.getString(3), BigDecimal.valueOf(r.getLong(4), scale).toPlainString())).list() : List.of();
        return new Status(pending, owner.currency(), owner.timeZone(), accounts);
    }

    @GetMapping("/status")
    Status status(Principal user) {
        return details(owner(user, false));
    }

    @PostMapping("/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void confirm(Principal user, @RequestBody Confirmation input) {
        Owner owner = owner(user, true);
        Status status = details(owner);
        if (!status.pending()) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if (!status.currency().equals(input.currency()) || input.timeZone() == null
                || !ZoneId.getAvailableZoneIds().contains(input.timeZone()) || input.accounts() == null
                || input.accounts().size() != status.accounts().size()) throw invalid();
        Map<UUID, BigDecimal> balances = new HashMap<>();
        for (var value : input.accounts()) {
            if (value == null || value.balance() == null || !value.balance().matches("-?[0-9]{1,19}([.][0-9]{1,4})?")) {
                throw invalid();
            }
            balances.put(value.id(), new BigDecimal(value.balance()));
        }
        for (var account : status.accounts()) {
            var value = balances.get(account.id());
            var source = new BigDecimal(account.balance());
            if (value == null || value.scale() > source.scale()) throw invalid();
            if (value.compareTo(source) == 0) continue;
            if (!account.type().equals("CARD") || value.compareTo(source.negate()) != 0) throw invalid();
            // Reversing the meaning of a legacy card value changes opening and
            // current balance by the same delta. Historical postings are untouched.
            db.sql("""
                    UPDATE account SET opening_minor = opening_minor::numeric - 2::numeric * balance_minor,
                        balance_minor = -balance_minor, version = version + 1
                    WHERE ledger_id = ? AND id = ?
                    """).params(owner.ledgerId(), account.id()).update();
            db.sql("INSERT INTO audit_log(ledger_id,user_id,action,record_id) VALUES (?,?,'CARD_SIGN',?)")
                    .params(owner.ledgerId(), owner.userId(), account.id()).update();
        }
        db.sql("UPDATE app_user SET time_zone = ? WHERE id = ?").params(input.timeZone(), owner.userId()).update();
        db.sql("UPDATE ledger SET time_zone = ? WHERE id = ?").params(input.timeZone(), owner.ledgerId()).update();
        db.sql("UPDATE legacy_import SET confirmed_at = now() WHERE user_id = ? AND ledger_id = ?")
                .params(owner.userId(), owner.ledgerId()).update();
    }

    private ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT);
    }
}
