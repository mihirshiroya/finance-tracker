package com.financetracker.insights;

import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;
import com.financetracker.ledger.LedgerTypes.Scope;
import static com.financetracker.insights.Projection.*;
import static org.assertj.core.api.Assertions.assertThat;

class ProjectionTests {
    private final LocalDate today = LocalDate.of(2028, 2, 28);
    private final UUID account = UUID.randomUUID();
    private final Scope scope = new Scope(UUID.randomUUID(), UUID.randomUUID(), "USD");

    private Flow flow(int offset, long amount) {
        return new Flow(UUID.randomUUID(), account, "Item", today.plusDays(offset), amount, false);
    }

    @Test
    void excludesUncertainIncomeAndOrdersExpensesBeforePay() {
        var rent = flow(1, -75000);
        var flows = new ArrayList<>(List.of(flow(-1,-10000), rent, flow(2,50000),
                flow(-1,50000), flow(30,-99999),
                new Flow(null,account,"Tentative",today,90000,true)));
        var base = calculate(scope, account,"Bank",100000,today,flows);
        assertThat(base.days()).hasSize(30);
        assertThat(base.lowest()).isEqualTo("150.00");
        assertThat(base.closing()).isEqualTo("650.00");
        flows.add(flow(1,-20000));
        var scenario = calculate(scope,account,"Bank",100000,today,flows);
        assertThat(scenario.shortfall()).isEqualTo(today.plusDays(1));
        assertThat(scenario.lowest()).isEqualTo("-50.00");
        assertThat(scenario.closing()).isEqualTo("450.00");
        flows.remove(rent);
        var paid = calculate(scope,account,"Bank",26000,today,flows);
        assertThat(paid.lowest()).isEqualTo("-40.00");
        assertThat(paid.closing()).isEqualTo("460.00");
        assertThat(calculate(scope,account,"Bank",100,today,List.of(flow(0,200),flow(0,-150))).lowest())
                .isEqualTo("-0.50");
    }
}
