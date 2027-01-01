package com.financetracker.ledger;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Currency;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.*;
import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.annotation.JsonDeserialize;

public final class LedgerTypes {
    private LedgerTypes() {}

    public record Scope(UUID ledgerId, UUID userId, String currency) {
        int scale() {
            return Currency.getInstance(currency).getDefaultFractionDigits();
        }

        public long parse(String text) {
            if (text == null || !text.matches("-?[0-9]{1,19}(\\.[0-9]{1,4})?")) throw invalid();
            var decimal = new BigDecimal(text);
            if (decimal.scale() > scale()) throw invalid();
            try {
                return decimal.movePointRight(scale()).longValueExact();
            } catch (ArithmeticException overflow) {
                throw invalid();
            }
        }

        public String format(long minor) {
            return BigDecimal.valueOf(minor, scale()).toPlainString();
        }
    }

    // Prevent JSON number coercion for decimal money and identifiers with leading zeros.
    public static final class Text extends ValueDeserializer<String> {
        @Override
        public String deserialize(JsonParser parser, DeserializationContext context) {
            if (!parser.hasToken(JsonToken.VALUE_STRING)) throw invalid();
            return parser.getString();
        }
    }

    public record Category(UUID id, String name) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Account(UUID id, String alias, String lastFour, String type, String currency,
                          String opening, String balance, long version) {}

    public record NewAccount(
            @NotBlank @Size(max = 100) @JsonDeserialize(using = Text.class) String alias,
            @Pattern(regexp = "[0-9]{4}") @JsonDeserialize(using = Text.class) String lastFour,
            @NotNull @Pattern(regexp = "BANK|CASH|WALLET|CARD") String type,
            @NotNull @JsonDeserialize(using = Text.class) String opening) {
        @JsonAnySetter
        public void rejectExtra(String key, Object value) {
            throw invalid();
        }
    }

    public record Entry(UUID id, UUID accountId, UUID categoryId, String amount, LocalDate postedOn,
                        String merchant, String notes, List<String> tags, long version) {}

    public record EntryInput(
            @NotNull UUID accountId, @NotNull UUID categoryId,
            @NotNull @JsonDeserialize(using = Text.class) String amount, @NotNull LocalDate postedOn,
            @NotNull @Size(max = 160) String merchant, @NotNull @Size(max = 2000) String notes,
            @NotNull @Size(max = 30) List<@NotBlank @Size(max = 64) String> tags,
            Long version, boolean confirmOverdraft) {}

    public static final class Rejected extends RuntimeException {
        public final int status;

        Rejected(int status, String code) {
            super(code);
            this.status = status;
        }
    }

    public static Rejected missing() { return new Rejected(404, "NOT_FOUND"); }
    public static Rejected invalid() { return new Rejected(422, "INVALID_REQUEST"); }
    public static Rejected conflict(String code) { return new Rejected(409, code); }
}
