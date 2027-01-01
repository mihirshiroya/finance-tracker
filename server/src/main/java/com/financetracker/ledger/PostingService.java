package com.financetracker.ledger;

import java.math.BigInteger;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import tools.jackson.databind.json.JsonMapper;

import static com.financetracker.ledger.LedgerTypes.*;

@Service
@Transactional(readOnly = true)
public class PostingService {
    private final JdbcClient db;
    private final JsonMapper json;

    PostingService(JdbcClient db, JsonMapper json) {
        this.db = db;
        this.json = json;
    }

    // R1 has one personal ledger. Serialize its writes before checking retry keys
    // or reading old postings, including edits that move money between accounts.
    @Transactional(propagation = Propagation.MANDATORY)
    public Scope scope(String email, boolean write) {
        var scope = db.sql("""
                select l.id as ledger_id, m.user_id, l.currency
                from ledger l join membership m on m.ledger_id = l.id
                join app_user u on u.id = m.user_id
                where u.email = ? and u.verified and m.role = 'OWNER'
                """ + (write ? " for update of l, m" : ""))
                .param(email).query(Scope.class).optional().orElseThrow(LedgerTypes::missing);
        if (write && db.sql("select frozen from ledger where id=?").param(scope.ledgerId()).query(Boolean.class).single()) {
            throw conflict("RECONCILIATION_REQUIRED");
        }
        if (write && db.sql("select exists(select 1 from legacy_import where ledger_id = ? and confirmed_at is null)")
                .param(scope.ledgerId()).query(Boolean.class).single()) {
            throw conflict("CONFIRM_MIGRATION");
        }
        return scope;
    }

    public List<Category> categories(String email) {
        return db.sql("select id, name from category where ledger_id = ? order by name")
                .param(scope(email, false).ledgerId()).query(Category.class).list();
    }

    public List<Account> accounts(String email) {
        var s = scope(email, false);
        return db.sql("select * from account where ledger_id = ? order by alias, id")
                .param(s.ledgerId()).query((rs, row) -> new Account(rs.getObject("id", UUID.class),
                        rs.getString("alias"), rs.getString("last_four"), rs.getString("type"), s.currency(),
                        s.format(rs.getLong("opening_minor")), s.format(rs.getLong("balance_minor")),
                        rs.getLong("version"))).list();
    }

    @Transactional
    public Account open(String email, String key, NewAccount input) {
        var s = scope(email, true);
        return once(s, key, input, Account.class, () -> {
            if (input.alias().codePoints().filter(Character::isDigit).count() > 4) throw invalid();
            var opening = s.parse(input.opening());
            String alias = input.alias().strip();
            var id = db.sql("""
                    insert into account(ledger_id, alias, last_four, type, currency, opening_minor, balance_minor)
                    values (?, ?, ?, ?, ?, ?, ?) returning id
                    """).params(s.ledgerId(), alias, input.lastFour(), input.type(), s.currency(), opening, opening)
                    .query(UUID.class).single();
            audit(s, "OPEN", id);
            return new Account(id, alias, input.lastFour(), input.type(), s.currency(),
                    s.format(opening), s.format(opening), 0);
        });
    }

    public List<Entry> entries(String email) {
        var s = scope(email, false);
        return db.sql("""
                select t.*, p.account_id, p.amount_minor, c.category_id
                from ledger_transaction t
                join posting p on p.ledger_id=t.ledger_id and p.transaction_id=t.id
                join category_line c on c.ledger_id=t.ledger_id and c.transaction_id=t.id
                where t.ledger_id = ? order by t.posted_on desc, t.id
                """).param(s.ledgerId()).query((rs, row) -> new Entry(rs.getObject("id", UUID.class),
                        rs.getObject("account_id", UUID.class), rs.getObject("category_id", UUID.class),
                        s.format(rs.getLong("amount_minor")), rs.getObject("posted_on", LocalDate.class),
                        rs.getString("merchant"), rs.getString("notes"),
                        List.of((String[]) rs.getArray("tags").getArray()), rs.getLong("version"))).list();
    }

    @Transactional
    public Entry create(String email, String key, EntryInput input) {
        if (input.version() != null) throw invalid();
        var s = scope(email, true);
        return once(s, key, input, Entry.class, () -> post(s, UUID.randomUUID(), input, null));
    }

    @Transactional
    public Entry edit(String email, UUID id, EntryInput input) {
        if (input.version() == null) throw invalid();
        var s = scope(email, true);
        return post(s, id, input, previous(s, id, input.version()));
    }

    @Transactional
    public void delete(String email, UUID id, long version, boolean confirm) {
        var s = scope(email, true);
        var old = previous(s, id, version);
        adjust(s, old, null, 0, confirm);
        db.sql("delete from ledger_transaction where ledger_id = ? and id = ?").params(s.ledgerId(), id).update();
        audit(s, "DELETE", id);
    }

    private record Previous(UUID accountId, long amountMinor, long version) {}

    private Previous previous(Scope s, UUID id, long version) {
        var old = db.sql("""
                select p.account_id, p.amount_minor, t.version
                from ledger_transaction t join posting p on p.ledger_id=t.ledger_id and p.transaction_id=t.id
                where t.ledger_id = ? and t.id = ? for update
                """).params(s.ledgerId(), id).query(Previous.class).optional().orElseThrow(LedgerTypes::missing);
        if (old.version() != version) throw conflict("STALE_VERSION");
        return old;
    }

    private Entry post(Scope s, UUID id, EntryInput input, Previous old) {
        long amount = s.parse(input.amount());
        if (amount == 0) throw invalid();
        var ledger = s.ledgerId();
        db.sql("select id from category where ledger_id = ? and id = ?")
                .params(ledger, input.categoryId()).query(UUID.class).optional().orElseThrow(LedgerTypes::missing);
        adjust(s, old, input.accountId(), amount, input.confirmOverdraft());
        String tags = json.writeValueAsString(input.tags());
        if (old == null) {
            db.sql("""
                    insert into ledger_transaction(id, ledger_id, currency, posted_on, merchant, notes, tags)
                    values (?, ?, ?, ?, ?, ?, array(select jsonb_array_elements_text(?::jsonb)))
                    """).params(id, ledger, s.currency(), input.postedOn(), input.merchant(), input.notes(), tags).update();
        } else {
            db.sql("""
                    update ledger_transaction set posted_on=?, merchant=?, notes=?,
                    tags=array(select jsonb_array_elements_text(?::jsonb)), version=version+1
                    where ledger_id=? and id=?
                    """).params(input.postedOn(), input.merchant(), input.notes(), tags, ledger, id).update();
            db.sql("delete from posting where ledger_id=? and transaction_id=?").params(ledger, id).update();
            db.sql("delete from category_line where ledger_id=? and transaction_id=?").params(ledger, id).update();
        }
        db.sql("insert into posting(ledger_id, transaction_id, account_id, currency, amount_minor) values (?,?,?,?,?)")
                .params(ledger, id, input.accountId(), s.currency(), amount).update();
        db.sql("insert into category_line(ledger_id, transaction_id, category_id, currency, amount_minor) values (?,?,?,?,?)")
                .params(ledger, id, input.categoryId(), s.currency(), amount).update();
        audit(s, old == null ? "CREATE" : "EDIT", id);
        return new Entry(id, input.accountId(), input.categoryId(), s.format(amount), input.postedOn(),
                input.merchant(), input.notes(), input.tags(), old == null ? 0 : old.version() + 1);
    }

    // Apply the net change once per account. Intermediate reversals may exceed long range.
    private void adjust(Scope s, Previous old, UUID target, long amount, boolean confirm) {
        var deltas = new LinkedHashMap<UUID, BigInteger>();
        if (old != null) deltas.put(old.accountId(), BigInteger.valueOf(old.amountMinor()).negate());
        if (target != null) deltas.merge(target, BigInteger.valueOf(amount), BigInteger::add);
        deltas.forEach((account, delta) -> {
            var balance = db.sql("select balance_minor from account where ledger_id=? and id=? for update")
                    .params(s.ledgerId(), account).query(Long.class).optional().orElseThrow(LedgerTypes::missing);
            var next = BigInteger.valueOf(balance).add(delta);
            if (next.bitLength() > 63) throw invalid();
            if (!confirm && delta.signum() < 0 && next.signum() < 0) throw conflict("LOW_BALANCE");
            db.sql("update account set balance_minor=?, version=version+1 where ledger_id=? and id=?")
                    .params(next.longValueExact(), s.ledgerId(), account).update();
        });
    }

    private void audit(Scope s, String action, UUID id) {
        db.sql("insert into audit_log(ledger_id, user_id, action, record_id) values (?,?,?,?)")
                .params(s.ledgerId(), s.userId(), action, id).update();
    }

    private record Replay(byte[] requestHash, String response) {}

    @Transactional(propagation = Propagation.MANDATORY)
    public <T> T once(Scope s, String key, Object request, Class<T> type, Supplier<T> write) {
        if (key == null || key.isBlank() || key.length() > 128) throw invalid();
        var hash = db.sql("select sha256(?)").param(json.writeValueAsBytes(request)).query(byte[].class).single();
        var previous = db.sql("""
                select request_hash, response::text from idempotency_key
                where ledger_id=? and user_id=? and key=?
                """).params(s.ledgerId(), s.userId(), key).query(Replay.class).optional();
        if (previous.isPresent()) {
            if (!Arrays.equals(previous.get().requestHash(), hash)) throw conflict("KEY_REUSED");
            return json.readValue(previous.get().response(), type);
        }
        var result = write.get();
        db.sql("""
                insert into idempotency_key(ledger_id, user_id, key, request_hash, response)
                values (?, ?, ?, ?, ?::jsonb)
                """).params(s.ledgerId(), s.userId(), key, hash, json.writeValueAsString(result)).update();
        return result;
    }
}
