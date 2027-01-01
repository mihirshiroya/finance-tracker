package com.financetracker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class FinanceApplication {
    public static void main(String[] args) {
        if (args.length == 1 && "--migrate-legacy".equals(args[0])) {
            com.financetracker.migration.LegacyMigration.run();
            return;
        }
        SpringApplication.run(FinanceApplication.class, args);
    }
}
