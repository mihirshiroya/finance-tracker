package com.financetracker.identity;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

public final class AuthRateLimit extends OncePerRequestFilter {
    private final Map<String, Integer> attempts = new HashMap<>();
    private long minute;

    private synchronized boolean allowed(String address) {
        long now = System.currentTimeMillis() / 60_000;
        if (minute != now) {
            attempts.clear();
            minute = now;
        }
        return attempts.merge(address, 1, Integer::sum) <= 30;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String path = request.getServletPath();
        if (request.getMethod().equals("POST") &&
                (path.startsWith("/api/v1/auth/") || path.startsWith("/webauthn/") || path.equals("/login/webauthn"))
                && !allowed(request.getRemoteAddr())) {
            response.setHeader("Retry-After", "60");
            response.setStatus(429);
            return;
        }
        chain.doFilter(request, response);
    }
}
