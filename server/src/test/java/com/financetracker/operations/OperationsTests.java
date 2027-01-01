package com.financetracker.operations;

import java.util.UUID;
import com.financetracker.ledger.PostingService;
import com.financetracker.ledger.LedgerTypes.NewAccount;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties="app.operator-email=operator@example.org")
@Transactional
class OperationsTests {
    @Test
    void freezesOnlyDiscrepantLedgersAndKeepsAmountsPrivate(@Autowired Operations ops,
            @Autowired PostingService ledger, @Autowired JdbcClient db) {
        var email = UUID.randomUUID()+"@example.org";
        db.sql("""
                with u as (insert into app_user(email,password_hash,verified) values (?,'unused',true) returning id),
                l as (insert into ledger(currency,time_zone) values ('USD','UTC') returning id)
                insert into membership(user_id,ledger_id,role) select u.id,l.id,'OWNER' from u,l
                """).param(email).update();
        var input = new NewAccount("Private wallet", null, "CASH", "10");
        var id = ledger.open(email,"one",input).id();
        ops.reconcile();
        ledger.open(email,"two",input);
        db.sql("update account set balance_minor=123456 where id=?").param(id).update();
        ops.reconcile();
        assertThatThrownBy(() -> ops.page(() -> email)).isInstanceOf(ResponseStatusException.class);
        assertThat(ops.page(() -> "operator@example.org")).contains("MISMATCH")
                .doesNotContain(email, "Private wallet", "123456");
        assertThatThrownBy(() -> ledger.open(email,"three",input)).hasMessage("RECONCILIATION_REQUIRED");
    }
}
