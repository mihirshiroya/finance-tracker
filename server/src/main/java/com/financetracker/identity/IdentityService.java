package com.financetracker.identity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class IdentityService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcClient db;
    private final PasswordEncoder passwords;
    private final ApplicationEventPublisher events;

    IdentityService(JdbcClient db, PasswordEncoder passwords, ApplicationEventPublisher events) {
        this.db = db;
        this.passwords = passwords;
        this.events = events;
    }

    @Transactional
    public void register(String email, String password) {
        String hash = encode(password);
        db.sql("""
                INSERT INTO app_user(email, password_hash) VALUES (?, ?)
                ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash
                WHERE NOT app_user.verified
                AND NOT EXISTS (SELECT 1 FROM legacy_import WHERE user_id = app_user.id)
                RETURNING id
                """).params(email, hash).query(UUID.class).optional()
                .ifPresent(id -> sendCode(id, email, "verify"));
    }

    @Transactional
    public void verify(String token) {
        UUID id = consume(token, "verify");
        db.sql("UPDATE app_user SET verified = true WHERE id = ?").param(id).update();
        db.sql("""
                WITH personal AS (
                    INSERT INTO ledger(currency, time_zone)
                    SELECT currency, time_zone FROM app_user WHERE id = ?
                    RETURNING id
                )
                INSERT INTO membership(user_id, ledger_id, role) SELECT ?, id, 'OWNER' FROM personal
                """).params(id, id).update();
    }

    @Transactional
    public void forgot(String email) {
        db.sql("""
                SELECT id FROM app_user WHERE email = ? AND
                (verified OR EXISTS (SELECT 1 FROM legacy_import WHERE user_id = app_user.id))
                """)
                .param(email).query(UUID.class).optional().ifPresent(id -> sendCode(id, email, "reset"));
    }

    @Transactional
    public void reset(String token, String password) {
        String hash = encode(password);
        UUID id = consume(token, "reset");
        String email = db.sql("UPDATE app_user SET password_hash = ?, verified = true WHERE id = ? RETURNING email")
                .params(hash, id).query(String.class).single();
        db.sql("DELETE FROM spring_session WHERE principal_name = ?").param(email).update();
    }

    private String encode(String password) {
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return passwords.encode(password);
    }

    private void sendCode(UUID id, String email, String purpose) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        db.sql("""
                INSERT INTO auth_code(user_id, purpose, digest, expires_at)
                VALUES (?, ?, ?, now() + interval '30 minutes')
                ON CONFLICT (user_id, purpose) DO UPDATE
                SET digest = excluded.digest, expires_at = excluded.expires_at
                """).params(id, purpose, digest(token)).update();
        events.publishEvent(new CodeDelivery(email, purpose, token));
    }

    private UUID consume(String token, String purpose) {
        return db.sql("""
                DELETE FROM auth_code WHERE digest = ? AND purpose = ? AND expires_at > now()
                RETURNING user_id
                """).params(digest(token), purpose).query(UUID.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
    }

    private static byte[] digest(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
