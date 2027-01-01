package com.financetracker.identity;

import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/v1")
class DataController {
    // Only these fixed identifiers are interpolated into queries. Exclude authentication
    // material, private session identifiers, retry caches and migration fingerprints.
    private static final List<String> RECORDS = List.of("import_item", "import_batch", "occurrence", "schedule", "posting",
            "category_line", "ledger_transaction", "budget", "account", "category",
            "audit_log", "legacy_id", "membership");

    private final JdbcClient db;
    private final JsonMapper json;
    private final PasswordEncoder passwords;

    DataController(JdbcClient db, JsonMapper json, PasswordEncoder passwords) {
        this.db = db;
        this.json = json;
        this.passwords = passwords;
    }

    private record Owner(UUID userId, UUID ledgerId, String role) {}

    private Owner personalLedger(String email, boolean lock) {
        var rows = db.sql("""
                select u.id as user_id, l.id as ledger_id, m.role
                from app_user u join membership m on m.user_id=u.id join ledger l on l.id=m.ledger_id
                where u.email=? and u.verified
                """ + (lock ? " for update of u,l,m" : "")).param(email).query(Owner.class).list();
        if (rows.size() != 1 || !"OWNER".equals(rows.getFirst().role) ||
                db.sql("select count(*) from membership where ledger_id=?")
                        .param(rows.getFirst().ledgerId).query(Long.class).single() != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return rows.getFirst();
    }

    private JsonNode records(String sql, Object id) {
        String result = db.sql("select coalesce(json_agg(r), '[]')::text from (" + sql + ") r")
                .param(id).query(String.class).single();
        return json.readTree(result);
    }

    @GetMapping("/me/export")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ResponseEntity<Map<String,JsonNode>> export(Principal principal) {
        var owner = personalLedger(principal.getName(), false);
        var data = new LinkedHashMap<String,JsonNode>();
        data.put("profile", records("select id,email,currency,time_zone,theme,verified from app_user where id=?", owner.userId));
        data.put("reminders", records("select * from reminder_preference where user_id=?", owner.userId));
        data.put("devices", records("select creation_time,last_access_time,expiry_time from spring_session where principal_name=?", principal.getName()));
        data.put("passkeys", records("""
                select c.label,c.created,c.last_used from user_credentials c
                join user_entities e on c.user_entity_user_id=e.id where e.name=?
                """, principal.getName()));
        data.put("ledger", records("select * from ledger where id=?", owner.ledgerId));
        for (String table : RECORDS) {
            data.put(table, records("select * from " + table + " where ledger_id=?", owner.ledgerId));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=finance-tracker.json")
                .body(data);
    }

    record Deletion(String password, String confirmation) {
        @Override public String toString() { return "Deletion[redacted]"; }
    }

    @PostMapping("/auth/delete-account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(Principal principal, @RequestBody Deletion request, HttpSession session) {
        if (!"DELETE".equals(request.confirmation) || request.password == null || request.password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var owner = personalLedger(principal.getName(), true);
        var hash = db.sql("select password_hash from app_user where id=?").param(owner.userId).query(String.class).single();
        if (!passwords.matches(request.password, hash)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        db.sql("delete from idempotency_key where ledger_id=?").param(owner.ledgerId).update();
        for (String table : RECORDS) {
            if (table.equals("membership")) {
                db.sql("delete from legacy_import where ledger_id=?").param(owner.ledgerId).update();
            }
            db.sql("delete from " + table + " where ledger_id=?").param(owner.ledgerId).update();
        }
        db.sql("delete from ledger where id=?").param(owner.ledgerId).update();
        db.sql("delete from spring_session where principal_name=? and session_id<>?").params(principal.getName(),session.getId()).update();
        db.sql("delete from app_user where id=?").param(owner.userId).update();
        session.invalidate();
    }
}
