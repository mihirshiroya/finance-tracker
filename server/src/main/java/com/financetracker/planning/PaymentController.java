package com.financetracker.planning;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import com.financetracker.ledger.LedgerTypes;
import com.financetracker.ledger.PostingService;
import com.financetracker.planning.ScheduleController.Occurrence;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.annotation.JsonDeserialize;

import static com.financetracker.ledger.LedgerTypes.*;

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
class PaymentController {
    private final JdbcClient db;
    private final PostingService ledger;
    private final ScheduleController schedules;

    PaymentController(JdbcClient db, PostingService ledger, ScheduleController schedules) {
        this.db = db;
        this.ledger = ledger;
        this.schedules = schedules;
    }

    record Settlement(@NotNull Long version, UUID transactionId, @JsonDeserialize(using=Text.class) String amount,
                      LocalDate postedOn, boolean confirmOverdraft) {}
    record Confirmation(UUID occurrenceId, Settlement settlement) {}
    record Undo(@NotNull Long version, boolean confirmOverdraft) {}
    record Reminders(@NotNull Boolean enabled, @NotNull @Min(0) @Max(30) Integer daysBefore) {}
    record Reminder(@NotNull Long version, @NotNull Boolean dismissed, LocalDate snoozeUntil) {}

    private Occurrence current(Scope s, UUID id, long version, String expectedState) {
        var bill = schedules.occurrence(s, id);
        if (bill.version() != version || !expectedState.equals(bill.state())) throw conflict("STALE_VERSION");
        return bill;
    }

    @GetMapping("/occurrences/{id}/matches")
    List<Entry> matches(Principal user, @PathVariable UUID id) {
        var s = ledger.scope(user.getName(), false);
        var bill = schedules.occurrence(s, id);
        if (!bill.state().equals("OPEN")) return List.of();
        return matches(s, bill);
    }

    private List<Entry> matches(Scope s, Occurrence bill) {
        return db.sql("""
                select t.id, c.category_id, t.posted_on, t.merchant, t.notes, t.tags, t.version
                from ledger_transaction t
                join posting p on p.ledger_id=t.ledger_id and p.transaction_id=t.id
                join category_line c on c.ledger_id=t.ledger_id and c.transaction_id=t.id
                where t.ledger_id=? and p.account_id=? and p.amount_minor=?
                  and t.posted_on between ? and ?
                  and not exists (select from occurrence o where o.transaction_id=t.id)
                order by t.posted_on desc, t.id
                """).params(s.ledgerId(), bill.accountId(), s.parse(bill.amount()),
                        bill.dueDate().minusDays(3), bill.dueDate().plusDays(3))
                .query((r, row) -> new Entry(r.getObject("id", UUID.class), bill.accountId(),
                        r.getObject("category_id", UUID.class), bill.amount(), r.getObject("posted_on", LocalDate.class),
                        r.getString("merchant"), r.getString("notes"), List.of((String[]) r.getArray("tags").getArray()),
                        r.getLong("version"))).list();
    }

    @PostMapping("/occurrences/{id}/settle")
    @Transactional
    Occurrence settle(Principal user, @PathVariable UUID id, @RequestHeader("Idempotency-Key") String key,
                      @Valid @RequestBody Settlement input) {
        var s = ledger.scope(user.getName(), true);
        return ledger.once(s, key, new Confirmation(id, input), Occurrence.class, () -> {
            var bill = current(s, id, input.version, "OPEN");
            var created = input.transactionId == null;
            UUID transaction = input.transactionId;
            if (created) {
                long amount = s.parse(input.amount);
                if (input.postedOn == null || Long.signum(amount) != Long.signum(s.parse(bill.amount()))) {
                    throw invalid();
                }
                var entry = new EntryInput(bill.accountId(), bill.categoryId(), input.amount, input.postedOn,
                        bill.name(), "", List.of(), null, input.confirmOverdraft);
                // The surrounding idempotency check owns client retries. Use a separate internal key so
                // the nested posting shares this transaction but cannot collide with a client request.
                transaction = ledger.create(user.getName(), UUID.randomUUID().toString(), entry).id();
            } else {
                if (input.amount != null || input.postedOn != null) throw invalid();
                db.sql("select id from ledger_transaction where ledger_id=? and id=?")
                        .params(s.ledgerId(), input.transactionId).query(UUID.class).optional()
                        .orElseThrow(LedgerTypes::missing);
                if (matches(s, bill).stream().noneMatch(e -> input.transactionId.equals(e.id()))) {
                    throw conflict("NO_LONGER_MATCHES");
                }
            }
            db.sql("""
                    update occurrence set state='PAID', transaction_id=?, created_payment=?, version=version+1,
                        dismissed=false, snooze_until=null where ledger_id=? and id=?
                    """).params(transaction, created, s.ledgerId(), id).update();
            return schedules.occurrence(s, id);
        });
    }

    @PostMapping("/occurrences/{id}/unlink")
    @Transactional
    Occurrence unlink(Principal user, @PathVariable UUID id, @Valid @RequestBody Undo input) {
        var s = ledger.scope(user.getName(), true);
        var bill = current(s, id, input.version, "PAID");
        if (bill.createdPayment()) {
            // Do not silently erase an edited payment. A changed version conflicts.
            ledger.delete(user.getName(), bill.transactionId(), 0, input.confirmOverdraft);
        } else {
            db.sql("""
                    update occurrence set state='OPEN', transaction_id=null, version=version+1
                    where ledger_id=? and id=?
                    """).params(s.ledgerId(), id).update();
        }
        return schedules.occurrence(s, id);
    }

    @GetMapping("/reminders")
    Reminders preferences(Principal user) {
        var s = ledger.scope(user.getName(), false);
        return db.sql("select enabled,days_before from reminder_preference where user_id=?")
                .param(s.userId()).query(Reminders.class).optional().orElse(new Reminders(true, 3));
    }

    @PutMapping("/reminders")
    @Transactional
    Reminders update(Principal user, @Valid @RequestBody Reminders preferences) {
        var s = ledger.scope(user.getName(), true);
        db.sql("""
                insert into reminder_preference(user_id,enabled,days_before) values (?,?,?)
                on conflict(user_id) do update set enabled=excluded.enabled, days_before=excluded.days_before
                """).params(s.userId(), preferences.enabled, preferences.daysBefore).update();
        return preferences;
    }

    @PostMapping("/occurrences/{id}/reminder")
    @Transactional
    Occurrence remind(Principal user, @PathVariable UUID id, @Valid @RequestBody Reminder input) {
        var s = ledger.scope(user.getName(), true);
        current(s, id, input.version, "OPEN");
        db.sql("""
                update occurrence set dismissed=?,snooze_until=?,adjusted=true,version=version+1
                where ledger_id=? and id=?
                """).params(input.dismissed, input.snoozeUntil, s.ledgerId(), id).update();
        return schedules.occurrence(s, id);
    }
}
