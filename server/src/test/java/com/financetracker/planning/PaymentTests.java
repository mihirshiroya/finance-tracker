package com.financetracker.planning;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

import com.financetracker.ledger.PostingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

import static com.financetracker.ledger.LedgerTypes.*;
import static com.financetracker.planning.PaymentController.*;
import static com.financetracker.planning.ScheduleController.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PaymentTests {
    @Autowired ScheduleController schedules;
    @Autowired PaymentController payments;
    @Autowired PostingService ledger;
    @Autowired JdbcClient db;

    private Occurrence bill(Principal user) {
        var account = ledger.open(user.getName(), "account", new NewAccount("Cash", null, "CASH", "1000"));
        var category = ledger.categories(user.getName()).getFirst();
        var terms = new Terms("Rent", account.id(), category.id(), "-750", LocalDate.now(),
                Recurrence.ONCE, false, false, null);
        schedules.create(user, "rent", terms);
        return schedules.occurrences(user).getFirst();
    }

    @Test
    void concurrentConfirmationCreatesOnePaymentAndUndoReversesOnlyThatPayment() throws Exception {
        var user = ScheduleTests.owner(db, "UTC");
        var item = bill(user);
        var input = new Settlement(0L, null, "-740", LocalDate.now(), false);
        var start = new CountDownLatch(1);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var requests = IntStream.range(0,20).mapToObj(i -> pool.submit(() -> {
                start.await();
                return payments.settle(user, item.id(), "pay", input);
            })).toList();
            start.countDown();
            var result = requests.getFirst().get();
            for (var response : requests) assertThat(response.get()).isEqualTo(result);
            assertThat(result.createdPayment()).isTrue();
        }
        assertThat(ledger.entries(user.getName())).hasSize(1);
        assertThat(ledger.accounts(user.getName()).getFirst().balance()).isEqualTo("260.00");
        assertThatThrownBy(() -> payments.settle(user, item.id(), "different", input)).hasMessage("STALE_VERSION");
        var reopened = payments.unlink(user, item.id(), new Undo(1L, false));
        assertThat(reopened.state()).isEqualTo("OPEN");
        assertThat(ledger.accounts(user.getName()).getFirst().balance()).isEqualTo("1000.00");
        assertThat(ledger.entries(user.getName())).isEmpty();
    }

    private Entry transaction(Principal user, Occurrence bill, String amount, int offset) {
        return ledger.create(user.getName(), UUID.randomUUID().toString(),
                new EntryInput(bill.accountId(), bill.categoryId(), amount, bill.dueDate().plusDays(offset),
                        "Rent", "", List.of(), null, true));
    }

    @Test
    void matchingIsScopedAndNeverPostsTwice() {
        var user = ScheduleTests.owner(db, "UTC");
        var stranger = ScheduleTests.owner(db, "UTC");
        var item = bill(user);
        var match = transaction(user, item, "-750", -3);
        transaction(user, item, "-750", 4);
        transaction(user, item, "750", 0);
        transaction(user, item, "-740", 0);
        var original = ledger.accounts(user.getName());
        assertThat(payments.matches(user, item.id())).containsExactly(match);
        assertThatThrownBy(() -> payments.matches(stranger, item.id())).hasMessage("NOT_FOUND");
        var input = new Settlement(0L, match.id(), null, null, false);
        assertThatThrownBy(() -> payments.settle(stranger, item.id(), "link", input)).hasMessage("NOT_FOUND");
        var linked = payments.settle(user, item.id(), "link", input);
        assertThat(linked.createdPayment()).isFalse();
        assertThat(ledger.accounts(user.getName())).isEqualTo(original);
        var restored = payments.unlink(user, item.id(), new Undo(1L, false));
        assertThat(ledger.accounts(user.getName())).isEqualTo(original);
        payments.settle(user, item.id(), "link2", new Settlement(restored.version(), match.id(), null, null, false));
        ledger.delete(user.getName(), match.id(), 0, false);
        assertThat(schedules.occurrences(user).getFirst().state()).isEqualTo("OPEN");
    }

    @Test
    void remindersArePrivateAndVersioned() {
        var user = ScheduleTests.owner(db, "UTC");
        var stranger = ScheduleTests.owner(db, "UTC");
        var item = bill(user);
        var preferences = new Reminders(false, 7);
        payments.update(user, preferences);
        assertThat(payments.preferences(user)).isEqualTo(preferences);
        assertThat(payments.preferences(stranger)).isEqualTo(new Reminders(true, 3));
        var reminder = new Reminder(0L, false, item.dueDate().plusDays(1));
        assertThatThrownBy(() -> payments.remind(stranger, item.id(), reminder)).hasMessage("NOT_FOUND");
        assertThat(payments.remind(user, item.id(), reminder).snoozeUntil()).isEqualTo(reminder.snoozeUntil());
        assertThatThrownBy(() -> payments.remind(user, item.id(), reminder)).hasMessage("STALE_VERSION");
    }
}
