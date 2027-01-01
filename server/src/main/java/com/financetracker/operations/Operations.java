package com.financetracker.operations;

import java.security.Principal;
import java.util.UUID;

import com.financetracker.planning.ScheduleController;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class Operations {
    private final JdbcClient db;
    private final TransactionTemplate tx;
    private final MeterRegistry metrics;
    private final ScheduleController schedules;
    private final String operator;

    Operations(JdbcClient db, TransactionTemplate tx, MeterRegistry metrics, ScheduleController schedules,
               @Value("${app.operator-email:}") String operator) {
        this.db = db;
        this.tx = tx;
        this.metrics = metrics;
        this.schedules = schedules;
        this.operator = operator;
    }

    @Scheduled(fixedDelayString = "PT1H")
    public void catchUp() {
        monitor("Schedules", () -> { schedules.catchUp(); return "OK"; });
    }

    @Scheduled(cron = "0 0 2 * * *", zone = "UTC")
    public void reconcile() {
        monitor("Reconciliation", () -> tx.execute(state -> {
            if (!db.sql("select pg_try_advisory_xact_lock(502602)").query(Boolean.class).single()) return null;
            // Recheck after taking the same ledger lock as the posting service.
            for (var id : db.sql("select distinct ledger_id from balance_discrepancy order by ledger_id")
                    .query(UUID.class).list()) {
                db.sql("select id from ledger where id=? for update").param(id).query(UUID.class).optional();
                db.sql("""
                        update ledger set frozen=true where id=? and exists
                        (select from balance_discrepancy where ledger_id=?)
                        """).params(id, id).update();
            }
            return db.sql("select exists(select from ledger where frozen)").query(Boolean.class).single()
                    ? "MISMATCH" : "OK";
        }));
    }

    private void monitor(String job, java.util.function.Supplier<String> work) {
        String status;
        try {
            status = work.get();
        } catch (RuntimeException failure) {
            status = "ERROR";
        }
        if (status == null) return;
        metrics.counter("finance.job.runs", "job", job, "status", status).increment();
        if (!status.equals("OK")) LoggerFactory.getLogger(Operations.class).error("{} job {}", job, status);
        db.sql("""
                insert into job_health(job,status) values (?,?) on conflict(job)
                do update set finished_at=now(), status=excluded.status
                """).params(job, status).update();
    }

    @GetMapping(value="/api/v1/operations", produces="text/html")
    public String page(Principal user) {
        if (operator.isBlank() || !operator.equalsIgnoreCase(user.getName()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var html = new StringBuilder("""
                <!doctype html><html lang="en"><meta name="viewport" content="width=device-width">
                <title>Operations</title><main><h1>Job health</h1>
                """);
        for (String job : new String[]{"Schedules", "Reconciliation"}) {
            var summary = db.sql("select status,finished_at from job_health where job=?").param(job)
                    .query((rs,i) -> rs.getString(1) + " at " + rs.getTimestamp(2).toInstant())
                    .optional().orElse("Awaiting first run");
            html.append("<h2>").append(job).append("</h2><p>").append(summary).append("</p>");
        }
        return html.append("</main></html>").toString();
    }
}
