package com.financetracker.identity;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class ImportedIdentityTests {
    @Test
    void importedUnverifiedUserMustProveControlOfMailbox(@Autowired IdentityService identities,
                                                        @Autowired JdbcClient db) {
        var email = UUID.randomUUID() + "@example.org";
        var hash = UUID.randomUUID().toString();
        var user = db.sql("INSERT INTO app_user(email,password_hash) VALUES (?,?) RETURNING id")
                .params(email, hash).query(UUID.class).single();
        var ledger = db.sql("INSERT INTO ledger(currency,time_zone) VALUES ('USD','UTC') RETURNING id")
                .query(UUID.class).single();
        db.sql("INSERT INTO membership(user_id,ledger_id,role) VALUES (?,?,'OWNER')").params(user, ledger).update();
        db.sql("INSERT INTO legacy_import(user_id,ledger_id,fingerprint) VALUES (?,?,?)")
                .params(user, ledger, new byte[32]).update();

        identities.register(email, UUID.randomUUID().toString());
        assertThat(db.sql("SELECT password_hash FROM app_user WHERE id=? AND NOT verified")
                .param(user).query(String.class).single()).isEqualTo(hash);
        assertThat(db.sql("SELECT count(*) FROM auth_code WHERE user_id=?")
                .param(user).query(Long.class).single()).isZero();

        identities.forgot(email);
        assertThat(db.sql("SELECT purpose FROM auth_code WHERE user_id=?")
                .param(user).query(String.class).single()).isEqualTo("reset");
    }
}
