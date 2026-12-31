package com.financetracker;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatusController {
    private final JdbcClient database;

    StatusController(JdbcClient database) {
        this.database = database;
    }

    @GetMapping("/api/v1/status")
    Status status() {
        database.sql("SELECT 1").query(Integer.class).single();
        return new Status("ok");
    }

    record Status(String status) {}
}
