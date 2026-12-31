package com.financetracker.identity;

import java.time.Instant;
import java.time.ZoneId;
import java.util.Currency;
import java.util.List;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class ProfileController {
    private final JdbcClient db;

    ProfileController(JdbcClient db) {
        this.db = db;
    }

    record Profile(String email, String currency, String timeZone, String theme) {}
    record Preferences(@NotBlank @Pattern(regexp = "[A-Z]{3}") String currency,
                       @NotBlank String timeZone,
                       @NotBlank @Pattern(regexp = "light|dark|system") String theme) {}
    record Device(String id, boolean current, Instant lastAccess) {}

    @GetMapping("/me")
    Profile profile(Authentication user) {
        return db.sql("SELECT email,currency,time_zone,theme FROM app_user WHERE email = ?")
                .param(user.getName()).query(Profile.class).single();
    }

    @PutMapping("/me")
    Profile update(Authentication user, @Valid @RequestBody Preferences preferences) {
        if (!ZoneId.getAvailableZoneIds().contains(preferences.timeZone())
                || Currency.getAvailableCurrencies().stream().noneMatch(c -> c.getCurrencyCode().equals(preferences.currency())
                        && c.getDefaultFractionDigits() >= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        // Display preferences are independent of the ledger's stored denominations.
        db.sql("UPDATE app_user SET currency = ?, time_zone = ?, theme = ? WHERE email = ?")
                .params(preferences.currency(), preferences.timeZone(), preferences.theme(), user.getName()).update();
        return profile(user);
    }

    @GetMapping("/sessions")
    List<Device> sessions(Authentication user, HttpSession session) {
        // The primary ID is independent of the secret browser session ID.
        return db.sql("""
                SELECT primary_id, session_id, last_access_time FROM spring_session
                WHERE principal_name = ? AND expiry_time > ? ORDER BY last_access_time DESC
                """).params(user.getName(), System.currentTimeMillis())
                .query((rs, row) -> new Device(rs.getString(1), session.getId().equals(rs.getString(2)),
                        Instant.ofEpochMilli(rs.getLong(3)))).list();
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revoke(Authentication user, HttpSession session, @PathVariable String id) {
        var deleted = db.sql("DELETE FROM spring_session WHERE principal_name = ? AND primary_id = ? RETURNING session_id")
                .params(user.getName(), id).query(String.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (session.getId().equals(deleted)) session.invalidate();
    }

    @DeleteMapping("/sessions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revokeAll(Authentication user, HttpSession session) {
        db.sql("DELETE FROM spring_session WHERE principal_name = ?").param(user.getName()).update();
        session.invalidate();
    }
}
