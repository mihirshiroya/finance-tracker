package com.financetracker.identity;

import java.security.Principal;
import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PasskeyController {
    private final JdbcClient db;

    PasskeyController(JdbcClient db) {
        this.db = db;
    }

    record Passkey(String id, String label) {}

    @GetMapping("/api/v1/passkeys")
    List<Passkey> list(Principal principal) {
        return db.sql("""
                select c.credential_id as id, c.label
                from user_credentials c
                join user_entities u on u.id = c.user_entity_user_id
                where u.name = ?
                order by c.created, c.credential_id
                """)
                .param(principal.getName())
                .query(Passkey.class)
                .list();
    }
}
