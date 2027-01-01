package com.financetracker.planning;

import java.security.Principal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import com.financetracker.ledger.PostingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

import static com.financetracker.ledger.LedgerTypes.*;
import static com.financetracker.planning.ScheduleController.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ScheduleTests {
    @Autowired ScheduleController service;
    @Autowired PostingService ledger;
    @Autowired JdbcClient db;

    static Principal owner(JdbcClient db, String zone) {
        String email = UUID.randomUUID() + "@example.org";
        db.sql("""
                with owner as (
                  insert into app_user(email,password_hash,verified,time_zone) values (?,'unused',true,?) returning id
                ), personal as (
                  insert into ledger(currency,time_zone) values ('USD','UTC') returning id
                )
                insert into membership(user_id,ledger_id,role) select owner.id, personal.id, 'OWNER' from owner, personal
                """).params(email, zone).update();
        return () -> email;
    }

    @Test
    void datesUseTheAnchorThroughLeapYearsAndShortMonths() {
        var jan = LocalDate.of(2024,1,31);
        var feb = LocalDate.of(2024,2,29);
        assertThat(service.preview(new Preview(jan, Recurrence.MONTHLY)))
                .containsExactly(jan, feb, LocalDate.of(2024,3,31));
        assertThat(service.preview(new Preview(feb, Recurrence.YEARLY)))
                .containsExactly(feb, LocalDate.of(2025,2,28), LocalDate.of(2026,2,28));
        assertThat(service.preview(new Preview(jan, Recurrence.FORTNIGHTLY)))
                .containsExactly(jan, jan.plusWeeks(2), jan.plusWeeks(4));
        assertThat(service.preview(new Preview(jan, Recurrence.ONCE))).containsExactly(jan);
    }

    @Test
    void skipPauseResumeAndCatchUpRespectTheOwnersLocalDate() {
        String zone = "Pacific/Kiritimati";
        var today = LocalDate.now(ZoneId.of(zone));
        var user = owner(db, zone);
        var stranger = owner(db, "UTC");
        var account = ledger.open(user.getName(), "account", new NewAccount("Home", null, "BANK", "1000"));
        var category = ledger.categories(user.getName()).getFirst();
        var terms = new Terms("Rent", account.id(), category.id(), "-50", today.minusWeeks(1),
                Recurrence.WEEKLY, false, false, null);
        var item = service.create(user, "rent", terms);
        assertThat(service.create(user, "rent", terms)).isEqualTo(item);
        assertThatThrownBy(() -> service.create(stranger, "rent", terms)).hasMessage("NOT_FOUND");
        var list = service.occurrences(user);
        var day = list.get(1);
        assertThat(day.dueDate()).isEqualTo(today);
        var skip = new Adjustment(day.version(), today, "-50", true);
        assertThatThrownBy(() -> service.adjust(stranger, day.id(), skip)).hasMessage("NOT_FOUND");
        service.adjust(user, day.id(), skip);
        assertThatThrownBy(() -> service.adjust(user, day.id(), skip)).hasMessage("STALE_VERSION");
        var pause = new Terms("Rent", item.accountId(), category.id(), "-50", item.anchor(),
                item.frequency(), false, true, item.version());
        var paused = service.edit(user, item.id(), pause);
        assertThat(service.occurrences(user)).extracting(Occurrence::state).containsExactly("OPEN","SKIPPED");
        service.edit(user, item.id(), new Terms("Rent", item.accountId(), category.id(), "-50", item.anchor(),
                item.frequency(), false, false, paused.version()));
        var resumed = service.occurrences(user);
        assertThat(resumed).hasSameSizeAs(list);
        assertThat(resumed.get(2).dueDate()).isEqualTo(today.plusWeeks(1));
        // Simulate an interrupted generator and two restarts.
        db.sql("delete from occurrence where schedule_id=? and due_date>?").params(item.id(), today).update();
        db.sql("update schedule set generated_through=? where id=?").params(today,item.id()).update();
        service.catchUp();
        service.catchUp();
        assertThat(service.occurrences(user)).hasSameSizeAs(list);
        assertThat(ledger.entries(user.getName())).isEmpty();
    }
}
