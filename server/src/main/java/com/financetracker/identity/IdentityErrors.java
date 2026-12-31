package com.financetracker.identity;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(basePackageClasses = AuthController.class)
class IdentityErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> rejected(ResponseStatusException exception) {
        var code = switch (exception.getStatusCode().value()) {
            case 401 -> "INVALID_CREDENTIALS";
            case 404 -> "NOT_FOUND";
            default -> "INVALID_REQUEST";
        };
        return ResponseEntity.status(exception.getStatusCode()).body(Map.of("code", code));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<?> invalid() {
        return ResponseEntity.badRequest().body(Map.of("code", "INVALID_REQUEST"));
    }
}
