package com.financetracker.ledger;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.json.JsonMapper;

import static com.financetracker.ledger.LedgerTypes.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class LedgerTests {
    @Autowired PostingService service;
    @Autowired JdbcClient db;
    @Autowired JsonMapper mapper;

    private String owner(String currency) {
        String email = UUID.randomUUID() + "@example.org";
        db.sql("""
                with owner as (
                  insert into app_user(email,password_hash,verified) values (?,'unused',true) returning id
                ), personal as (
                  insert into ledger(currency,time_zone) values (?,'UTC') returning id
                )
                insert into membership(user_id,ledger_id,role) select owner.id, personal.id, 'OWNER' from owner, personal
                """).params(email, currency).update();
        return email;
    }

    private EntryInput input(UUID account, UUID category, String amount, Long version, boolean confirm) {
        return new EntryInput(account, category, amount, LocalDate.of(2026, 12, 1), "Market", "Dinner",
                List.of("family", "groceries"), version, confirm);
    }

    private void reconciled(UUID account) {
        var difference = db.sql("""
                select balance_minor - opening_minor - coalesce((select sum(amount_minor) from posting where account_id = a.id),0)
                from account a where a.id=?
                """).param(account).query(Long.class).single();
        assertThat(difference).isZero();
    }

    @Test
    void concurrentRetriesPostExactlyOnceAndVersionedMutationsReconcile() throws Exception {
        String email = owner("INR");
        var initial = new NewAccount("Primary", "0012", "BANK", "1000");
        var account = service.open(email, "initial", initial);
        assertThat(service.open(email, "initial", initial)).isEqualTo(account);
        var category = service.categories(email).getFirst().id();
        var expense = input(account.id(), category, "-19.90", null, false);
        var start = new CountDownLatch(1);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var retries = IntStream.range(0, 20).mapToObj(i -> pool.submit(() -> {
                start.await();
                return service.create(email, "concurrent", expense);
            })).toList();
            start.countDown();
            var result = retries.getFirst().get();
            for (var future : retries) assertThat(future.get()).isEqualTo(result);
            assertThat(service.entries(email)).containsExactly(result);
        }
        var entry = service.entries(email).getFirst();
        assertThat(service.accounts(email).getFirst().balance()).isEqualTo("980.10");
        reconciled(account.id());
        assertThat(db.sql("select count(*) from audit_log where record_id=?").param(entry.id())
                .query(Long.class).single()).isEqualTo(1);
        assertThatThrownBy(() -> service.create(email, "concurrent", input(account.id(), category, "-20", null, false)))
                .hasMessage("KEY_REUSED");
        var updated = service.edit(email, entry.id(), input(account.id(), category, "1.25", 0L, false));
        assertThat(service.accounts(email).getFirst().balance()).isEqualTo("1001.25");
        reconciled(account.id());
        assertThatThrownBy(() -> service.delete(email, entry.id(), 0, false)).hasMessage("STALE_VERSION");
        service.delete(email, entry.id(), updated.version(), false);
        assertThat(service.entries(email)).isEmpty();
        assertThat(service.accounts(email).getFirst().balance()).isEqualTo("1000.00");
        reconciled(account.id());
    }

    @Test
    void foreignAccountsAndCategoriesAreInaccessibleAndMidEditFailureRollsBack() {
        var alice = owner("USD");
        var bob = owner("USD");
        var personal = service.open(alice, "a", new NewAccount("Personal", null, "CASH", "50"));
        var other = service.open(bob, "a", new NewAccount("Other", null, "WALLET", "20"));
        var category = service.categories(alice).getFirst().id();
        var foreignCategory = service.categories(bob).getFirst().id();
        var entry = service.create(alice, "b", input(personal.id(), category, "-30", null, false));
        assertThat(service.accounts(bob)).containsExactly(other);
        assertThat(service.entries(bob)).isEmpty();
        assertThatThrownBy(() -> service.delete(bob, entry.id(), 0, false)).hasMessage("NOT_FOUND");
        assertThatThrownBy(() -> service.create(bob, "b", input(other.id(), category, "-10", null, false)))
                .hasMessage("NOT_FOUND");
        assertThatThrownBy(() -> service.edit(bob, entry.id(), input(other.id(), foreignCategory, "5", 0L, false)))
                .hasMessage("NOT_FOUND");
        // The first balance update reverses the original expense. The second fails ownership.
        var before = service.accounts(alice);
        assertThatThrownBy(() -> service.edit(alice, entry.id(), input(other.id(), category, "10", 0L, false)))
                .hasMessage("NOT_FOUND");
        assertThat(service.accounts(alice)).isEqualTo(before);
        assertThat(service.accounts(bob)).containsExactly(other);
        assertThat(service.entries(alice)).containsExactly(entry);
        reconciled(personal.id());
        reconciled(other.id());
    }

    @Test
    void rejectsSensitiveAccountFieldsAndNonTextMoney() {
        for (String data : List.of("{\"alias\":\"Mine\",\"cvv\":\"123\"}", "{\"opening\":12.5}")) {
            assertThatThrownBy(() -> mapper.readValue(data, NewAccount.class)).isInstanceOf(RuntimeException.class);
        }
    }

    @Test
    void minorUnitsAndOverdraftConsent() {
        var owner = owner("JPY");
        var category = service.categories(owner).getFirst().id();
        var account = service.open(owner, "a", new NewAccount("Card", null, "CARD", "19"));
        assertThatThrownBy(() -> service.create(owner, "b", input(account.id(), category, "-19.10", null, false)))
                .hasMessage("INVALID_REQUEST");
        assertThatThrownBy(() -> service.create(owner, "b", input(account.id(), category, "-20", null, false)))
                .hasMessage("LOW_BALANCE");
        assertThat(service.entries(owner)).isEmpty();
        service.create(owner, "b", input(account.id(), category, "-20", null, true));
        assertThat(service.accounts(owner).getFirst().balance()).isEqualTo("-1");
        reconciled(account.id());
    }
}
