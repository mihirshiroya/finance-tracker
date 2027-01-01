package com.financetracker.imports;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;
import org.apache.commons.csv.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.NumberToTextConverter;
import org.springframework.web.multipart.MultipartFile;
import static com.financetracker.ledger.LedgerTypes.invalid;

final class Statement {
    // Only preview values leave the parser. Never execute formulas, load external
    // references, or persist the source statement.
    static List<List<String>> parse(MultipartFile file) {
        try {
            String name = Objects.requireNonNull(file.getOriginalFilename()).toLowerCase(Locale.ROOT);
            if (file.getSize() > 1_048_576) throw invalid();
            List<List<String>> table = new ArrayList<>();
            if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
                try (var book = WorkbookFactory.create(file.getInputStream())) {
                    for (var row : book.getSheetAt(0)) {
                        if (row.getLastCellNum() > 64 || table.size() > 500) throw invalid();
                        var cells = new ArrayList<String>();
                        for (int i = 0; i < row.getLastCellNum(); i++) {
                            Cell cell = row.getCell(i);
                            if (cell == null) cells.add("");
                            else cells.add(switch (cell.getCellType()) {
                                case STRING -> cell.getStringCellValue();
                                case BLANK -> "";
                                case NUMERIC -> DateUtil.isCellDateFormatted(cell)
                                    ? cell.getLocalDateTimeCellValue().toLocalDate().toString()
                                    : NumberToTextConverter.toText(cell.getNumericCellValue());
                                default -> throw invalid();
                            });
                        }
                        if (!cells.isEmpty()) table.add(cells);
                    }
                }
            } else {
                String data = new String(file.getBytes(), StandardCharsets.UTF_8).replaceFirst("^\uFEFF", "");
                if (name.endsWith(".csv")) {
                    try (var csv = CSVParser.parse(data, CSVFormat.DEFAULT)) {
                        for (var row : csv) {
                            if (table.size() > 500 || row.size() > 64) throw invalid();
                            table.add(row.toList());
                        }
                    }
                } else if (name.endsWith(".ofx")) {
                    table.add(List.of("Date","Merchant","Amount"));
                    // OFX SGML permits omitted end tags on scalar values.
                    var records = Pattern.compile("(?is)<STMTTRN>(.*?)</STMTTRN>").matcher(data);
                    while (records.find()) {
                        if (table.size() > 500) throw invalid();
                        String block = records.group(1);
                        String date = field(block,"DTPOSTED").substring(0,8);
                        String merchant = field(block,"NAME");
                        table.add(List.of(LocalDate.parse(date, DateTimeFormatter.BASIC_ISO_DATE).toString(),
                                merchant.isEmpty() ? field(block,"MEMO") : merchant, field(block,"TRNAMT")));
                    }
                } else throw invalid();
            }
            if (table.size() < 2 || table.getFirst().size() < 3) throw invalid();
            return table;
        } catch (IOException | RuntimeException ex) {
            throw invalid();
        }
    }

    private static String field(String block, String tag) {
        var match = Pattern.compile("(?i)<"+tag+">([^<\\r\\n]*)").matcher(block);
        return match.find() ? match.group(1).strip().replace("&amp;","&") : "";
    }
}
