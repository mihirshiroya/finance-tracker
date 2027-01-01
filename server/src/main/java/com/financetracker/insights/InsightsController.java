package com.financetracker.insights;

import com.financetracker.ledger.PostingService;
import java.security.Principal;
import java.time.*;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.annotation.JsonDeserialize;

import static com.financetracker.insights.Projection.*;
import static com.financetracker.ledger.LedgerTypes.*;

@RestController
@RequestMapping("/api/v1")
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
class InsightsController {
    private final PostingService ledger;
    private final JdbcClient db;

    InsightsController(PostingService ledger, JdbcClient db) {
        this.ledger = ledger;
        this.db = db;
    }

    record Scenario(UUID accountId, LocalDate date, @JsonDeserialize(using = Text.class) String amount) {}

    @GetMapping("/forecast")
    public List<Outlook> forecast(Principal user) {
        return calculateFor(user, null);
    }

    @PostMapping("/forecast/scenario")
    public List<Outlook> scenario(Principal user, @RequestBody Scenario expense) {
        return calculateFor(user, expense);
    }

    private List<Outlook> calculateFor(Principal user, Scenario expense) {
        var s = ledger.scope(user.getName(), false);
        var zone = db.sql("select time_zone from app_user where id=?").param(s.userId()).query(String.class).single();
        var today = LocalDate.now(ZoneId.of(zone));
        record Balance(UUID id, String alias, long balanceMinor) {}
        var accounts = db.sql("select id, alias, balance_minor from account where ledger_id=? order by alias,id")
                .param(s.ledgerId()).query(Balance.class).list();
        var flows = new ArrayList<>(db.sql("""
                select id, account_id, name, due_date, amount_minor as amount, tentative
                from occurrence where ledger_id=? and state='OPEN' and due_date < ?
                  and (amount_minor < 0 or (not tentative and due_date >= ?))
                order by id
                """).params(s.ledgerId(), today.plusDays(30), today).query(Flow.class).list());
        if (expense != null) {
            long amount = s.parse(expense.amount);
            if (amount <= 0 || expense.date == null || expense.date.isBefore(today)
                    || !expense.date.isBefore(today.plusDays(30))) throw invalid();
            if (accounts.stream().noneMatch(a -> a.id().equals(expense.accountId))) throw missing();
            flows.add(new Flow(null, expense.accountId, "What-if expense", expense.date, -amount, false));
        }
        return accounts.stream().map(a -> calculate(s, a.id(), a.alias(), a.balanceMinor(), today, flows)).toList();
    }

    record Budget(UUID id, UUID categoryId, String name, String currency, String limit, long version,
                  String actual, String committed, String remaining, List<Line> items) {}
    record Line(UUID id, UUID categoryId, LocalDate date, String name, String amount, boolean committed) {}
    record Cap(UUID id, UUID categoryId, String name, long limitMinor, long version) {}
    record Limit(YearMonth month, UUID categoryId, @JsonDeserialize(using = Text.class) String limit,
                 Long version) {}

    @GetMapping("/budgets")
    public List<Budget> budgets(Principal user, @RequestParam YearMonth month) {
        var s = ledger.scope(user.getName(), false);
        var start = month.atDay(1);
        var end = start.plusMonths(1);
        var items = db.sql("""
                select t.id, c.category_id, t.posted_on, t.merchant, c.amount_minor, false
                from ledger_transaction t join category_line c on (t.ledger_id,t.id)=(c.ledger_id,c.transaction_id)
                where t.ledger_id=? and t.posted_on>=? and t.posted_on<? and c.amount_minor<0
                union all
                select id,category_id,due_date,name,amount_minor,true from occurrence
                where ledger_id=? and due_date>=? and due_date<? and state='OPEN' and amount_minor<0
                order by 3,1
                """).params(s.ledgerId(), start, end, s.ledgerId(), start, end)
                .query((r,i) -> new Line(r.getObject(1, UUID.class), r.getObject(2, UUID.class),
                        r.getObject(3, LocalDate.class), r.getString(4),
                        s.format(Math.negateExact(r.getLong(5))), r.getBoolean(6))).list();
        return db.sql("""
                select b.id, b.category_id, coalesce(c.name, 'All expenses') as name, b.limit_minor, b.version
                from budget b left join category c on (b.ledger_id,b.category_id)=(c.ledger_id,c.id)
                where b.ledger_id=? and b.month=? order by name
                """).params(s.ledgerId(), start).query(Cap.class).list().stream().map(cap -> {
            var lines = items.stream().filter(i -> cap.categoryId == null || cap.categoryId.equals(i.categoryId)).toList();
            long actual = 0, committed = 0;
            for (Line line : lines) {
                if (line.committed) committed = Math.addExact(committed, s.parse(line.amount));
                else actual = Math.addExact(actual, s.parse(line.amount));
            }
            return new Budget(cap.id, cap.categoryId, cap.name, s.currency(), s.format(cap.limitMinor), cap.version,
                    s.format(actual), s.format(committed), s.format(Math.subtractExact(cap.limitMinor - actual, committed)), lines);
        }).toList();
    }

    record Saved(UUID id) {}

    @PutMapping("/budgets")
    @Transactional
    public Saved save(Principal user, @RequestHeader("Idempotency-Key") String key, @RequestBody Limit input) {
        var s = ledger.scope(user.getName(), true);
        return ledger.once(s, key, input, Saved.class, () -> {
            long limit = s.parse(input.limit);
            if (limit < 0 || input.month == null) throw invalid();
            if (input.categoryId != null && db.sql("select id from category where ledger_id=? and id=?")
                    .params(s.ledgerId(), input.categoryId).query(UUID.class).optional().isEmpty()) throw missing();
            var start = input.month.atDay(1);
            var result = input.version == null
                    ? db.sql("""
                        insert into budget(ledger_id, month, category_id, limit_minor) values (?,?,?,?)
                        on conflict do nothing returning id
                        """).params(s.ledgerId(), start, input.categoryId, limit)
                    : db.sql("""
                        update budget set limit_minor=?, version=version+1
                        where ledger_id=? and month=? and category_id is not distinct from ? and version=?
                        returning id
                        """).params(limit, s.ledgerId(), start, input.categoryId, input.version);
            var id = result.query(UUID.class).optional().orElseThrow(() -> conflict("STALE_VERSION"));
            return new Saved(id);
        });
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<?> error(Rejected ex) {
        return ResponseEntity.status(ex.status).body(Map.of("code", ex.getMessage()));
    }

    @ExceptionHandler({ArithmeticException.class, org.springframework.http.converter.HttpMessageNotReadableException.class})
    ResponseEntity<?> malformed() {
        return error(invalid());
    }
}
