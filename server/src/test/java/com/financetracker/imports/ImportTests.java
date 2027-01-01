package com.financetracker.imports;

import com.financetracker.ledger.PostingService;
import java.io.ByteArrayOutputStream;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import static com.financetracker.imports.ImportController.*;
import static com.financetracker.ledger.LedgerTypes.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest
class ImportTests {
    @Autowired ImportController imports;
    @Autowired PostingService ledger;
    @Autowired JdbcClient db;

    private Principal owner() {
        String email = UUID.randomUUID()+"@example.test";
        db.sql("""
                with owner as (
                  insert into app_user(email,password_hash,verified) values (?,'unused',true) returning id
                ), personal as (
                  insert into ledger(currency,time_zone) values ('USD','UTC') returning id
                )
                insert into membership(user_id,ledger_id,role) select owner.id, personal.id, 'OWNER' from owner, personal
                """).param(email).update();
        return () -> email;
    }

    @Test
    void duplicatePreviewAndSafeUndo() throws Exception {
        var user = owner();
        var other = owner();
        var email = user.getName();
        var id = ledger.open(email,"first",new NewAccount("Bank",null,"BANK","100")).id();
        var cat = ledger.categories(email).getFirst().id();
        var date = LocalDate.of(2026,1,1);
        var first = new Row(date,"=SUM(1)", "-10");
        var input = new Request(id,cat,List.of(first,first,new Row(date,"Books","-20")),false);
        assertThat(imports.preview(user,input)).containsExactly(false,true,false);
        assertThatThrownBy(() -> imports.preview(other,input)).isInstanceOf(Rejected.class);
        var result = imports.post(user,"post",input);
        assertThat(result.changed()).isEqualTo(2);
        assertThat(imports.post(user,"post",input)).isEqualTo(result);
        assertThat(imports.post(user,"again",input).changed()).isZero();
        assertThat(imports.batches(user)).hasSize(1);
        assertThat(imports.batches(other)).isEmpty();
        assertThatThrownBy(() -> imports.undo(other,result.id(),"x", false)).isInstanceOf(Rejected.class);
        assertThat(new String(imports.export(user,id,date,date,"csv").getBody())).contains("'=SUM(1)");
        assertThat(new String(imports.export(user,id,date,date,"pdf").getBody())).startsWith("%PDF");
        var book = ledger.entries(email).stream().filter(e -> e.merchant().equals("Books")).findFirst().orElseThrow();
        ledger.edit(email,book.id(),new EntryInput(id,cat,"-24",date,"Books","",List.of(),0L,false));
        assertThat(imports.post(user,"retry after edit",input).changed()).isZero();
        assertThat(imports.undo(user,result.id(),"undo",false).changed()).isOne();
        assertThat(ledger.accounts(email).getFirst().balance()).isEqualTo("76.00");
    }

    @Test
    void parsesThreeStatementFormats() throws Exception {
        var csv = "Date,Merchant,Amount\n2026-01-01,\"Cafe, Bar\",-10";
        assertThat(parse("file.csv", csv.getBytes())).containsExactly("2026-01-01","Cafe, Bar","-10");
        var ofx = "<OFX><STMTTRN><DTPOSTED>20260101<NAME>Cafe<TRNAMT>-10</STMTTRN></OFX>";
        assertThat(parse("file.ofx", ofx.getBytes())).containsExactly("2026-01-01","Cafe","-10");
        try (var book = new XSSFWorkbook()) {
            var sheet=book.createSheet();
            var heading=sheet.createRow(0);
            heading.createCell(0).setCellValue("Date");
            heading.createCell(1).setCellValue("Merchant");
            heading.createCell(2).setCellValue("Amount");
            var line=sheet.createRow(1);
            line.createCell(0).setCellValue("2026-01-01");
            line.createCell(1).setCellValue("Cafe");
            line.createCell(2).setCellValue(-10);
            var bytes = new ByteArrayOutputStream();
            book.write(bytes);
            assertThat(parse("file.xlsx",bytes.toByteArray())).containsExactly("2026-01-01","Cafe","-10");
        }
    }

    private List<String> parse(String name,byte[] data) {
        return Statement.parse(new MockMultipartFile("file",name,null,data)).get(1);
    }
}
