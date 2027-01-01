package com.financetracker.planning;

import java.util.Map;

import com.financetracker.ledger.LedgerTypes.Rejected;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MethodArgumentNotValidException;

@RestControllerAdvice(basePackageClasses = PlanningErrors.class)
class PlanningErrors {
    @ExceptionHandler(Rejected.class)
    ResponseEntity<?> rejected(Rejected error) {
        return ResponseEntity.status(error.status).body(Map.of("code", error.getMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, ServletRequestBindingException.class,
            MethodArgumentTypeMismatchException.class, MethodArgumentNotValidException.class})
    ResponseEntity<?> invalid() {
        return ResponseEntity.status(422).body(Map.of("code", "INVALID_REQUEST"));
    }

    @ExceptionHandler(TransientDataAccessException.class)
    ResponseEntity<?> retry() {
        return ResponseEntity.status(503).body(Map.of("code", "RETRY"));
    }
}
