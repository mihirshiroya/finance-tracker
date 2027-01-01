package com.financetracker.identity;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest
@Transactional
class DataControllerTests {
    @Autowired DataController controller;
    @Autowired JdbcClient db;
    @Autowired PasswordEncoder encoder;

    private UUID owner(String email, String password) {
        UUID user = db.sql("insert into app_user(email,password_hash,verified) values (?,?,true) returning id")
                .params(email, encoder.encode(password)).query(UUID.class).single();
        UUID ledger = db.sql("insert into ledger(currency,time_zone) values ('USD','UTC') returning id")
                .query(UUID.class).single();
        db.sql("insert into membership values (?,?,'OWNER')").params(user,ledger).update();
        db.sql("""
                insert into account(ledger_id,alias,type,currency,opening_minor,balance_minor)
                values (?,?,'BANK','USD',100,100)
                """).params(ledger,email.substring(0,4)).update();
        return ledger;
    }

    @Test
    void exportsOnlyOwnRecordsAndDeletesOnlyAfterConfirmation() {
        String email = UUID.randomUUID()+"@example.org", password = UUID.randomUUID().toString();
        UUID ledger = owner(email,password);
        String other = UUID.randomUUID()+"@example.org";
        UUID unrelated = owner(other,password);
        var body = controller.export(() -> email).getBody();
        assertThat(body.get("account").size()).isOne();
        assertThat(body.toString()).contains(email, ledger.toString()).doesNotContain(other, unrelated.toString(),
                "password_hash", password, "session_id");
        var session = new MockHttpSession();
        controller.delete(() -> email, new DataController.Deletion(password,"DELETE"),session);
        assertThat(session.isInvalid()).isTrue();
        assertThat(db.sql("select count(*) from app_user where email=?").param(email).query(Integer.class).single()).isZero();
        assertThat(db.sql("select count(*) from ledger where id=?").param(ledger).query(Integer.class).single()).isZero();
        assertThat(controller.export(() -> other).getBody().get("account").size()).isOne();
    }

    @Test
    void rejectsWrongPassword() {
        String email = UUID.randomUUID()+"@example.org";
        owner(email,UUID.randomUUID().toString());
        assertThatThrownBy(() -> controller.delete(() -> email,
                new DataController.Deletion("wrong","DELETE"),new MockHttpSession()))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("401");
    }

    @Test
    void refusesSharedLedger() {
        String email = UUID.randomUUID()+"@example.org";
        String password = UUID.randomUUID().toString();
        var id = owner(email,password);
        String other = UUID.randomUUID()+"@example.org";
        owner(other,password);
        db.sql("insert into membership select id,?,'VIEWER' from app_user where email=?").params(id,other).update();
        assertThatThrownBy(() -> controller.delete(() -> email,
                new DataController.Deletion(password,"DELETE"),new MockHttpSession()))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
    }
}
