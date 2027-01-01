package com.financetracker;

import java.net.URI;
import java.net.http.*;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

/** Opt-in. Adds 20 disposable users and 200,000 historical postings. Never run on live data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@EnabledIfEnvironmentVariable(named = "FINANCE_BENCHMARK", matches = "true")
class PlanningLoadTests {
    @LocalServerPort int port;
    @Autowired JdbcClient db;
    @Autowired PasswordEncoder passwords;
    @Autowired JsonMapper json;

    final HttpClient client = HttpClient.newHttpClient();
    final String password = UUID.randomUUID().toString();
    final LocalDate today = LocalDate.now(ZoneOffset.UTC);
    static final int USERS = 20;
    static final int WARMUP = 3;
    static final int ROUNDS = 10;

    private class Session {
        String cookie;
        String csrf;
        List<UUID> bills;

        String request(String path, Object input) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/" + path))
                    .timeout(Duration.ofSeconds(30));
            if (cookie != null) builder.header("Cookie", cookie);
            if (input != null) {
                builder.header("Content-Type","application/json").header("X-CSRF-TOKEN",csrf)
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(input)));
            }
            var response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).as(path).isBetween(200, 299);
            for (var value : response.headers().allValues("Set-Cookie")) {
                if (value.startsWith("SESSION=")) cookie = value.split(";")[0];
            }
            return response.body();
        }

        Session(String encoded) throws Exception {
            String email = UUID.randomUUID() + "@example.test";
            var owner = db.sql("insert into app_user(email,password_hash,verified) values (?,?,true) returning id")
                    .params(email, encoded).query(UUID.class).single();
            var ledger = db.sql("insert into ledger(currency,time_zone) values ('USD','UTC') returning id")
                    .query(UUID.class).single();
            db.sql("insert into membership values (?,?,'OWNER')").params(owner,ledger).update();
            var category = db.sql("select id from category where ledger_id=? limit 1").param(ledger).query(UUID.class).single();
            var account = db.sql("""
                    insert into account(ledger_id,alias,type,currency,opening_minor,balance_minor)
                    values (?,'Cash','CASH','USD',2000000,1000000) returning id
                    """).param(ledger).query(UUID.class).single();
            db.sql("""
                    insert into ledger_transaction(ledger_id,currency,posted_on,merchant,notes,tags)
                    select ?,'USD',current_date-(n%365),'Shop','','{}' from generate_series(1,10000) n
                    """).param(ledger).update();
            db.sql("""
                    insert into posting select ledger_id,id,?,currency,-100 from ledger_transaction where ledger_id=?
                    """).params(account,ledger).update();
            db.sql("""
                    insert into category_line select ledger_id,id,?,currency,-100 from ledger_transaction where ledger_id=?
                    """).params(category,ledger).update();
            db.sql("""
                    insert into schedule(ledger_id,account_id,category_id,name,amount_minor,anchor,frequency,tentative,generated_through)
                    select ?,?,?,'Bill',-100,current_date+(n%30),'ONCE',false,current_date+365 from generate_series(1,100) n
                    """).params(ledger,account,category).update();
            bills = db.sql("""
                    insert into occurrence(ledger_id,schedule_id,account_id,category_id,name,amount_minor,original_date,due_date,tentative)
                    select ledger_id,id,account_id,category_id,name,amount_minor,anchor,anchor,false from schedule
                    where ledger_id=? returning id
                    """).param(ledger).query(UUID.class).list();
            csrf = json.readTree(request("auth/csrf",null)).get("token").asString();
            request("auth/login",Map.of("email",email,"password",password));
            csrf = json.readTree(request("auth/csrf",null)).get("token").asString();
        }
    }

    private long p95(List<Long> nanos) {
        assertThat(nanos).hasSize(USERS*ROUNDS);
        return nanos.stream().sorted().toList().get((int)Math.ceil(nanos.size()*.95)-1);
    }

    @Test
    void concurrentPlanning() throws Exception {
        assertThat(db.sql("select current_database()").query(String.class).single()).endsWith("_benchmark");
        String encoded = passwords.encode(password);
        var sessions = new ArrayList<Session>();
        for (int i=0;i<USERS;i++) sessions.add(new Session(encoded));
        var reads = new ConcurrentLinkedQueue<Long>();
        var writes = new ConcurrentLinkedQueue<Long>();
        var start = new CountDownLatch(1);
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var results = sessions.stream().map(s -> pool.submit(() -> {
                start.await();
                for (int i=0;i<WARMUP+ROUNDS;i++) {
                    var before = System.nanoTime();
                    String forecast = s.request("forecast",null);
                    long read = System.nanoTime()-before;
                    assertThat(json.readTree(forecast).get(0).get("days").size()).isEqualTo(30);
                    var payment = Map.of("version",0,"amount","-1.00","postedOn",today.toString(),"confirmOverdraft",false);
                    before = System.nanoTime();
                    String result = s.request("occurrences/"+s.bills.get(i)+"/settle",payment);
                    long write = System.nanoTime()-before;
                    assertThat(json.readTree(result).get("state").asString()).isEqualTo("PAID");
                    if (i>=WARMUP) {
                        reads.add(read);
                        writes.add(write);
                    }
                }
                return true;
            })).toList();
            start.countDown();
            for (var result : results) result.get();
        }
        long read = p95(new ArrayList<>(reads)), write = p95(new ArrayList<>(writes));
        System.out.printf(Locale.ROOT,"HTTP p95 forecast %.2f ms, settlement %.2f ms (%d samples each)%n",
                read/1e6,write/1e6,reads.size());
        assertThat(db.sql("select count(*) from balance_discrepancy").query(Long.class).single()).isZero();
        assertThat(read).isLessThan(500_000_000L);
        assertThat(write).isLessThan(900_000_000L);
    }
}
