package com.financetracker.ledger;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MethodArgumentNotValidException;

import static com.financetracker.ledger.LedgerTypes.*;

@RestController
@RequestMapping("/api/v1")
class LedgerController {
    private final PostingService ledger;

    LedgerController(PostingService ledger) {
        this.ledger = ledger;
    }

    @GetMapping("/accounts")
    List<Account> accounts(Principal user) {
        return ledger.accounts(user.getName());
    }

    @PostMapping("/accounts")
    Account createAccount(Principal user, @RequestHeader("Idempotency-Key") String key,
                          @Valid @RequestBody NewAccount input) {
        return ledger.open(user.getName(), key, input);
    }

    @GetMapping("/categories")
    List<Category> categories(Principal user) {
        return ledger.categories(user.getName());
    }

    @GetMapping("/transactions")
    List<Entry> transactions(Principal user) {
        return ledger.entries(user.getName());
    }

    @PostMapping("/transactions")
    Entry create(Principal user, @RequestHeader("Idempotency-Key") String key,
                 @Valid @RequestBody EntryInput input) {
        return ledger.create(user.getName(), key, input);
    }

    @PutMapping("/transactions/{id}")
    Entry edit(Principal user, @PathVariable UUID id, @Valid @RequestBody EntryInput input) {
        return ledger.edit(user.getName(), id, input);
    }

    @DeleteMapping("/transactions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(Principal user, @PathVariable UUID id, @RequestParam long version,
                @RequestParam(defaultValue = "false") boolean confirmOverdraft) {
        ledger.delete(user.getName(), id, version, confirmOverdraft);
    }

    @ExceptionHandler(Rejected.class)
    ResponseEntity<?> problem(Rejected failure) {
        return ResponseEntity.status(failure.status).body(Map.of("code", failure.getMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, ServletRequestBindingException.class,
            MethodArgumentNotValidException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalidRequest() {
        return problem(invalid());
    }

    @ExceptionHandler(TransientDataAccessException.class)
    ResponseEntity<?> retry() {
        return ResponseEntity.status(503).body(Map.of("code", "RETRY"));
    }
}
