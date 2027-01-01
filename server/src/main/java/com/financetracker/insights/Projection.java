package com.financetracker.insights;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import com.financetracker.ledger.LedgerTypes.Scope;

final class Projection {
    record Flow(UUID id, UUID accountId, String name, LocalDate dueDate, long amount, boolean tentative) {}
    record Event(UUID id, String name, LocalDate dueDate, String amount, String balance) {}
    record Day(LocalDate date, String closing, List<Event> events) {}
    record Outlook(UUID accountId, String alias, String currency, String posted, String lowest,
                   LocalDate lowDate, LocalDate shortfall, String closing, List<Day> days) {}

    static Outlook calculate(Scope scope, UUID account, String alias, long posted,
                             LocalDate today, List<Flow> flows) {
        var included = flows.stream()
                .filter(f -> f.accountId.equals(account) && f.dueDate.isBefore(today.plusDays(30)))
                .filter(f -> f.amount < 0 || (!f.tentative && !f.dueDate.isBefore(today)))
                .sorted(Comparator.comparing(Flow::dueDate).thenComparingLong(Flow::amount))
                .toList();
        long balance = posted, low = posted;
        LocalDate lowDate = today, shortfall = posted < 0 ? today : null;
        var days = new ArrayList<Day>();
        int index = 0;
        for (int d = 0; d < 30; d++) {
            var day = today.plusDays(d);
            var events = new ArrayList<Event>();
            while (index < included.size() && !included.get(index).dueDate.isAfter(day)) {
                var flow = included.get(index++);
                balance = Math.addExact(balance, flow.amount);
                if (balance < low) {
                    low = balance;
                    lowDate = day;
                }
                if (balance < 0 && shortfall == null) shortfall = day;
                events.add(new Event(flow.id, flow.name, flow.dueDate, scope.format(flow.amount),
                        scope.format(balance)));
            }
            days.add(new Day(day, scope.format(balance), events));
        }
        return new Outlook(account, alias, scope.currency(), scope.format(posted), scope.format(low),
                lowDate, shortfall, scope.format(balance), days);
    }
}
