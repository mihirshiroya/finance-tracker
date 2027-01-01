package com.financetracker.imports;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.apache.commons.csv.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import static com.financetracker.ledger.LedgerTypes.*;

final class Exports {
    static byte[] csv(Account account, List<Entry> rows) throws IOException {
        var output = new StringWriter();
        try (var csv = new CSVPrinter(output, CSVFormat.DEFAULT)) {
            csv.printRecord("Date","Merchant","Amount","Currency","Notes");
            for (var row : rows) csv.printRecord(row.postedOn(),safe(row.merchant()),row.amount(),
                    account.currency(),safe(row.notes()));
        }
        return output.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static String safe(String cell) {
        String value = cell.stripLeading();
        return !value.isEmpty() && "=+-@".indexOf(value.charAt(0))>=0 ? "'"+cell : cell;
    }

    static byte[] pdf(Account account, List<Entry> rows) throws IOException {
        var output = new ByteArrayOutputStream();
        try (var document = new PDDocument()) {
            var font = new PDType1Font(Standard14Fonts.FontName.COURIER);
            for (int start=0; start<Math.max(1,rows.size()); start+=26) {
                var page = new PDPage();
                document.addPage(page);
                try (var text = new PDPageContentStream(document,page)) {
                    text.beginText();
                    text.setFont(font,9);
                    text.setLeading(13);
                    text.newLineAtOffset(36,745);
                    text.showText("Transactions in "+account.currency()+"   |   "+ascii(account.alias()).substring(0,Math.min(70,ascii(account.alias()).length())));
                    text.newLine();
                    text.newLine();
                    for (var row : rows.subList(start,Math.min(rows.size(),start+26))) {
                        String merchant = ascii(row.merchant());
                        text.showText(String.format("%s %24s   %.60s",row.postedOn(),row.amount(),merchant));
                        text.newLine();
                        if (merchant.length()>60) text.showText(merchant.substring(60));
                        text.newLine();
                    }
                    text.endText();
                }
            }
            document.save(output);
        }
        return output.toByteArray();
    }

    private static String ascii(String value) {
        return value.replaceAll("[^ -~]","?");
    }
}
