package com.financetracker.planning;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static com.financetracker.ledger.LedgerTypes.invalid;

enum Recurrence {
    ONCE, WEEKLY, FORTNIGHTLY, MONTHLY, YEARLY;

    // Always advance from the anchor so February never changes the March due date.
    List<LocalDate> dates(LocalDate anchor, LocalDate from, LocalDate through, int limit) {
        if (anchor == null || anchor.getYear() < 1900 || anchor.getYear() > 9997) throw invalid();
        var result = new ArrayList<LocalDate>();
        for (int n = 0; result.size() < limit; n++) {
            LocalDate date = switch (this) {
                case ONCE -> anchor;
                case WEEKLY -> anchor.plusWeeks(n);
                case FORTNIGHTLY -> anchor.plusWeeks(2L * n);
                case MONTHLY -> anchor.plusMonths(n);
                case YEARLY -> anchor.plusYears(n);
            };
            if (date.isAfter(through)) break;
            if (!date.isBefore(from)) result.add(date);
            if (this == ONCE) break;
        }
        return result;
    }
}
