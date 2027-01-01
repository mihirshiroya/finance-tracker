package com.financetracker.planning;

import java.security.Principal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import com.financetracker.ledger.LedgerTypes;
import com.financetracker.ledger.PostingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.annotation.JsonDeserialize;

import static com.financetracker.ledger.LedgerTypes.*;

@EnableScheduling
@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true)
class ScheduleController {
    private final JdbcClient db;
    private final PostingService ledger;

    ScheduleController(JdbcClient db, PostingService ledger) {
        this.db = db;
        this.ledger = ledger;
    }

    record Preview(@NotNull LocalDate anchor, @NotNull Recurrence frequency) {}
    record Terms(@NotBlank @Size(max=100) String name, @NotNull UUID accountId,
                 @NotNull UUID categoryId, @NotNull @JsonDeserialize(using=Text.class) String amount,
                 @NotNull LocalDate anchor, @NotNull Recurrence frequency, boolean tentative,
                 Boolean paused, Long version) {}
    record Adjustment(@NotNull Long version, @NotNull LocalDate dueDate,
                      @NotNull @JsonDeserialize(using=Text.class) String amount, boolean skip) {}
    record Schedule(UUID id, String name, UUID accountId, UUID categoryId, String amount,
                    LocalDate anchor, Recurrence frequency, boolean tentative, boolean paused, long version) {}
    record Occurrence(UUID id, UUID scheduleId, UUID accountId, UUID categoryId, String name,
                      String amount, LocalDate originalDate, LocalDate dueDate, boolean tentative,
                      String state, long version, UUID transactionId, boolean dismissed, LocalDate snoozeUntil, boolean createdPayment) {}

    @PostMapping("/schedules/preview")
    List<LocalDate> preview(@Valid @RequestBody Preview input) {
        return input.frequency.dates(input.anchor, input.anchor, LocalDate.MAX, 3);
    }

    private RowMapper<Schedule> scheduleMapper(Scope s) {
        return (r, row) -> new Schedule(r.getObject("id", UUID.class), r.getString("name"),
                r.getObject("account_id", UUID.class), r.getObject("category_id", UUID.class),
                s.format(r.getLong("amount_minor")), r.getObject("anchor", LocalDate.class),
                Recurrence.valueOf(r.getString("frequency")), r.getBoolean("tentative"),
                r.getBoolean("paused"), r.getLong("version"));
    }

    private RowMapper<Occurrence> occurrenceMapper(Scope s) {
        return (r, row) -> new Occurrence(r.getObject("id", UUID.class), r.getObject("schedule_id", UUID.class),
                r.getObject("account_id", UUID.class), r.getObject("category_id", UUID.class), r.getString("name"),
                s.format(r.getLong("amount_minor")), r.getObject("original_date", LocalDate.class),
                r.getObject("due_date", LocalDate.class), r.getBoolean("tentative"), r.getString("state"),
                r.getLong("version"), r.getObject("transaction_id", UUID.class),
                r.getBoolean("dismissed"), r.getObject("snooze_until", LocalDate.class), r.getBoolean("created_payment"));
    }

    @GetMapping("/schedules")
    List<Schedule> schedules(Principal user) {
        var s = ledger.scope(user.getName(), false);
        return db.sql("select * from schedule where ledger_id=? order by name,id")
                .param(s.ledgerId()).query(scheduleMapper(s)).list();
    }

    @GetMapping("/occurrences")
    List<Occurrence> occurrences(Principal user) {
        var s = ledger.scope(user.getName(), false);
        return db.sql("select * from occurrence where ledger_id=? and state <> 'PAUSED' order by due_date,id")
                .param(s.ledgerId()).query(occurrenceMapper(s)).list();
    }

    Occurrence occurrence(Scope s, UUID id) {
        return db.sql("select * from occurrence where ledger_id=? and id=? and state <> 'PAUSED'")
                .params(s.ledgerId(), id).query(occurrenceMapper(s)).optional().orElseThrow(LedgerTypes::missing);
    }

    private long validate(Scope s, Terms input) {
        long amount = s.parse(input.amount);
        if (amount == 0 || (input.tentative && amount < 0)) throw invalid();
        input.frequency.dates(input.anchor, input.anchor, input.anchor, 1);
        db.sql("""
                select a.id from account a join category c on c.ledger_id=a.ledger_id
                where a.ledger_id=? and a.id=? and c.id=?
                """).params(s.ledgerId(), input.accountId, input.categoryId)
                .query(UUID.class).optional().orElseThrow(LedgerTypes::missing);
        return amount;
    }

    private LocalDate today(Scope s) {
        return LocalDate.now(ZoneId.of(db.sql("select time_zone from app_user where id=?")
                .param(s.userId()).query(String.class).single()));
    }

    @PostMapping("/schedules")
    @Transactional
    Schedule create(Principal user, @RequestHeader("Idempotency-Key") String key, @Valid @RequestBody Terms input) {
        var s = ledger.scope(user.getName(), true);
        return ledger.once(s, key, input, Schedule.class, () -> {
            long amount = validate(s, input);
            var item = db.sql("""
                    insert into schedule(ledger_id,account_id,category_id,name,amount_minor,anchor,frequency,tentative)
                    values (?,?,?,?,?,?,?,?) returning *
                    """).params(s.ledgerId(), input.accountId, input.categoryId, input.name.strip(), amount,
                            input.anchor, input.frequency.name(), input.tentative).query(scheduleMapper(s)).single();
            generate(item.id, item.anchor, item.frequency, item.anchor, today(s).plusYears(1));
            return item;
        });
    }

    @PutMapping("/schedules/{id}")
    @Transactional
    Schedule edit(Principal user, @PathVariable UUID id, @Valid @RequestBody Terms input) {
        var s = ledger.scope(user.getName(), true);
        var old = db.sql("select * from schedule where ledger_id=? and id=?")
                .params(s.ledgerId(), id).query(scheduleMapper(s)).optional().orElseThrow(LedgerTypes::missing);
        if (input.version == null || input.paused == null) throw invalid();
        if (input.version != old.version) throw conflict("STALE_VERSION");
        long amount = validate(s, input);
        var item = db.sql("""
                update schedule set account_id=?,category_id=?,name=?,amount_minor=?,anchor=?,frequency=?,
                    tentative=?,paused=?,version=version+1 where ledger_id=? and id=? returning *
                """).params(input.accountId, input.categoryId, input.name.strip(), amount, input.anchor,
                        input.frequency.name(), input.tentative, input.paused, s.ledgerId(), id)
                .query(scheduleMapper(s)).single();
        var today = today(s);
        // Retain paid, skipped and overdue records. Preserve individual overrides when regenerating.
        if (item.paused) {
            db.sql("""
                    update occurrence set state='PAUSED',version=version+1
                    where schedule_id=? and state='OPEN' and due_date>?
                    """).params(id, today).update();
        } else {
            db.sql("""
                    delete from occurrence where schedule_id=? and
                    ((state='PAUSED' and (due_date<? or not adjusted))
                     or (state='OPEN' and due_date>=? and not adjusted))
                    """).params(id, today, today).update();
            db.sql("update occurrence set state='OPEN',version=version+1 where schedule_id=? and state='PAUSED'")
                    .param(id).update();
            generate(item.id, item.anchor, item.frequency, today, today.plusYears(1));
        }
        return item;
    }

    @PutMapping("/occurrences/{id}")
    @Transactional
    Occurrence adjust(Principal user, @PathVariable UUID id, @Valid @RequestBody Adjustment input) {
        var s = ledger.scope(user.getName(), true);
        var old = occurrence(s, id);
        if (input.version != old.version || old.state.equals("PAID")) throw conflict("STALE_VERSION");
        long amount = s.parse(input.amount);
        if (amount == 0 || Long.signum(amount) != Long.signum(s.parse(old.amount))) throw invalid();
        return db.sql("""
                update occurrence set due_date=?,amount_minor=?,adjusted=true,state=?,version=version+1
                where ledger_id=? and id=? returning *
                """).params(input.dueDate, amount, input.skip ? "SKIPPED" : "OPEN", s.ledgerId(), id)
                .query(occurrenceMapper(s)).single();
    }

    private void generate(UUID id, LocalDate anchor, Recurrence frequency, LocalDate from, LocalDate through) {
        var dates = frequency.dates(anchor, from, through, Integer.MAX_VALUE).stream()
                .map(LocalDate::toString).collect(Collectors.joining(","));
        if (!dates.isEmpty()) db.sql("""
                insert into occurrence(ledger_id,schedule_id,account_id,category_id,name,amount_minor,
                    original_date,due_date,tentative)
                select ledger_id,id,account_id,category_id,name,amount_minor,d,d,tentative
                from schedule cross join unnest(string_to_array(?, ',')::date[]) as dates(d)
                where id=? and not paused on conflict(schedule_id,original_date) do nothing
                """).params(dates, id).update();
        db.sql("update schedule set generated_through=? where id=?").params(through, id).update();
    }

    record Pending(UUID id, LocalDate anchor, String frequency, LocalDate generatedThrough, String timeZone) {}

    @Scheduled(fixedDelayString = "PT1H")
    @Transactional
    public void catchUp() {
        if (!db.sql("select pg_try_advisory_xact_lock(502601)").query(Boolean.class).single()) return;
        var tasks = db.sql("""
                select s.id, s.anchor, s.frequency, s.generated_through, u.time_zone
                from schedule s join membership m on m.ledger_id=s.ledger_id and m.role='OWNER'
                join app_user u on u.id=m.user_id
                where not s.paused and (s.generated_through is null or
                    s.generated_through < (now() at time zone u.time_zone)::date + interval '1 year')
                for update of s skip locked
                """).query(Pending.class).list();
        for (var task : tasks) {
            var start = task.generatedThrough == null ? task.anchor : task.generatedThrough.plusDays(1);
            var end = LocalDate.now(ZoneId.of(task.timeZone)).plusYears(1);
            generate(task.id, task.anchor, Recurrence.valueOf(task.frequency), start, end);
        }
    }
}
