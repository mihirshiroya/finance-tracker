package com.financetracker.imports;

import java.io.IOException;
import java.security.Principal;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import com.financetracker.ledger.PostingService;
import static com.financetracker.ledger.LedgerTypes.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.annotation.JsonDeserialize;

@RestController
@RequestMapping("/api/v1")
class ImportController {
    private final PostingService ledger;
    private final JdbcClient db;

    ImportController(PostingService ledger, JdbcClient db) {
        this.ledger = ledger;
        this.db = db;
    }

    record Row(@NotNull LocalDate date, @NotBlank @Size(max=160) String merchant,
               @NotNull @JsonDeserialize(using=Text.class) String amount) {}
    record Request(@NotNull UUID accountId, @NotNull UUID categoryId,
                   @NotEmpty @Size(max=500) List<@Valid @NotNull Row> rows, boolean confirmOverdraft) {}
    record Batch(UUID id, Instant createdAt, int count, boolean undone) {}
    record Result(UUID id, int changed, int skipped) {}
    record Undo(UUID id, boolean confirmed) {}

    @PostMapping("/imports/parse")
    List<List<String>> parse(@RequestParam MultipartFile file) {
        return Statement.parse(file);
    }

    private record Key(UUID account, LocalDate date, String merchant, long amount) {
        Key { merchant = merchant.strip().toLowerCase(Locale.ROOT); }
    }

    // Recheck under the ledger lock at commit. Retain hashes across edits so a
    // re-upload cannot silently recreate an edited transaction.
    private List<Boolean> duplicates(String email, Scope scope, Request request) {
        if (ledger.accounts(email).stream().noneMatch(a -> a.id().equals(request.accountId))
                || ledger.categories(email).stream().noneMatch(c -> c.id().equals(request.categoryId))) throw missing();
        var seen = ledger.entries(email).stream().map(e -> new Key(e.accountId(), e.postedOn(),
                e.merchant(), scope.parse(e.amount()))).collect(Collectors.toSet());
        var hashes = new HashSet<>(db.sql("select encode(source_hash,'hex') from import_item where ledger_id=?")
                .param(scope.ledgerId()).query(String.class).list());
        return request.rows.stream().map(row -> {
            long amount = scope.parse(row.amount);
            if (amount == 0) throw invalid();
            var key = new Key(request.accountId, row.date, row.merchant, amount);
            return !seen.add(key) || hashes.contains(hash(key));
        }).toList();
    }

    private static String hash(Key key) {
        try {
            return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                    .digest(key.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }

    @PostMapping("/imports/preview")
    @Transactional(readOnly=true)
    public List<Boolean> preview(Principal user, @Valid @RequestBody Request input) {
        return duplicates(user.getName(), ledger.scope(user.getName(), false), input);
    }

    @GetMapping("/imports")
    @Transactional(readOnly=true)
    public List<Batch> batches(Principal user) {
        var s = ledger.scope(user.getName(), false);
        return db.sql("""
                select b.id, b.created_at, count(i.transaction_id)::int, b.undone
                from import_batch b left join import_item i on i.batch_id=b.id
                where b.ledger_id=? group by b.id order by b.created_at desc
                """).param(s.ledgerId()).query((r,n) -> new Batch(r.getObject(1,UUID.class),
                        r.getTimestamp(2).toInstant(),r.getInt(3),r.getBoolean(4))).list();
    }

    @PostMapping("/imports")
    @Transactional
    public Result post(Principal user, @RequestHeader("Idempotency-Key") String key,
                       @Valid @RequestBody Request input) {
        String email = user.getName();
        var s = ledger.scope(email, true);
        return ledger.once(s,key,input,Result.class,() -> {
            var skip = duplicates(email,s,input);
            if (!skip.contains(false)) return new Result(null,0,skip.size());
            var id = db.sql("insert into import_batch(ledger_id) values (?) returning id")
                    .param(s.ledgerId()).query(UUID.class).single();
            int count = 0;
            for (int i=0; i<skip.size(); i++) {
                if (skip.get(i)) continue;
                Row row = input.rows.get(i);
                var entry = ledger.create(email,UUID.randomUUID().toString(),new EntryInput(
                        input.accountId,input.categoryId,row.amount,row.date,row.merchant.strip(),
                        "",List.of(),null,input.confirmOverdraft));
                var source = hash(new Key(input.accountId,row.date,row.merchant,s.parse(row.amount)));
                db.sql("insert into import_item values (?,?,?,decode(?,'hex'))")
                        .params(s.ledgerId(),id,entry.id(),source).update();
                count++;
            }
            return new Result(id,count,skip.size()-count);
        });
    }

    @PostMapping("/imports/{id}/undo")
    @Transactional
    public Result undo(Principal user, @PathVariable UUID id, @RequestHeader("Idempotency-Key") String key,
                       @RequestParam(defaultValue="false") boolean confirmOverdraft) {
        var s = ledger.scope(user.getName(),true);
        return ledger.once(s,key,new Undo(id,confirmOverdraft),Result.class,() -> {
            int changed = db.sql("update import_batch set undone=true where ledger_id=? and id=? and not undone")
                    .params(s.ledgerId(),id).update();
            if (changed == 0) throw missing();
            var transactions = db.sql("""
                    select t.id, t.version=0 and not exists (
                      select 1 from occurrence where transaction_id=t.id) as untouched
                    from import_item i join ledger_transaction t on i.transaction_id=t.id
                    join posting p on p.transaction_id=t.id
                    where i.ledger_id=? and i.batch_id=? order by p.amount_minor
                    """).params(s.ledgerId(),id).query((r,n) -> Map.entry(r.getObject(1,UUID.class),r.getBoolean(2))).list();
            int count=0;
            for (var item : transactions) {
                if (!item.getValue()) continue;
                ledger.delete(user.getName(),item.getKey(),0,confirmOverdraft);
                count++;
            }
            return new Result(id,count,transactions.size()-count);
        });
    }

    @GetMapping("/exports")
    @Transactional(readOnly=true)
    public ResponseEntity<byte[]> export(Principal user,@RequestParam UUID accountId,
            @RequestParam LocalDate from,@RequestParam LocalDate to,@RequestParam String format) throws IOException {
        if (!Set.of("csv","pdf").contains(format) || from.isAfter(to)) throw invalid();
        var account = ledger.accounts(user.getName()).stream().filter(a -> a.id().equals(accountId))
                .findFirst().orElseThrow(() -> missing());
        var entries = ledger.entries(user.getName()).stream().filter(e -> e.accountId().equals(accountId)
                && !e.postedOn().isBefore(from) && !e.postedOn().isAfter(to)).toList();
        boolean pdf = format.equals("pdf");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("Content-Disposition","attachment; filename=transactions."+format)
                .contentType(pdf ? MediaType.APPLICATION_PDF : MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .body(pdf ? Exports.pdf(account,entries) : Exports.csv(account,entries));
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<?> error(Rejected ex) {
        return ResponseEntity.status(ex.status).body(Map.of("code",ex.getMessage()));
    }
}
