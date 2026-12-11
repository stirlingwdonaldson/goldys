package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CtbInvoiceCorrectionMigrationIntegrationTest {
  private static final String MIGRATION =
      "db/migration/V154__ctb_invoice_placeholder_holds_and_unknown_split.sql";
  private static final String DOG_STREET_HEADER = "c0ff9f18-7b55-45a9-9afe-8d742b3e3071";
  private static final String GARAGISTE_HEADER = "494671dd-5de4-4529-bcff-445bd124f4ca";
  private static final String CHICKEN_TWISTS = "bdc1a514-d484-4da2-b3e3-80fbb42850c0";
  private static final String ROO_POPS = "952ef043-1417-49f4-a2fc-dcab3861602c";
  private static final String MERGED_ID = "7795cd05-7f2b-3db8-a760-f43dcafdcc44";
  private static final UUID DOG_STREET_INVOICE =
      UUID.nameUUIDFromBytes("invoice:name:dog street::Unknown".getBytes(StandardCharsets.UTF_8));

  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired javax.sql.DataSource dataSource;

  private UUID raw;

  @BeforeEach
  void seedProductionShape() {
    jdbc.update(
        "truncate table stock_item, canonical_invoice_line, canonical_invoice, canonical_supplier, invoice_ingest_flag");
    raw =
        ingestion.ingestPush(
            "CTB",
            "ctb-invoices",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            ("seed-" + UUID.randomUUID()).getBytes(StandardCharsets.UTF_8),
            "UTF-8",
            "ctb-invoices");
    jdbc.update(
        "insert into canonical_supplier (id, logical_entity_id, source_system, source_record_ref, name, valid_from, recorded_at, raw_record_id) values (gen_random_uuid(), gen_random_uuid(), 'CTB', 'name:dog street', 'Dog Street', now(), now(), ?)",
        raw);
    header(
        DOG_STREET_HEADER,
        MERGED_ID,
        "Unknown",
        "Dog Street",
        "Unknown",
        "2026-09-11",
        "275",
        true);
    header(
        GARAGISTE_HEADER,
        MERGED_ID,
        "Unknown",
        "Garagiste Vintners",
        "Unknown",
        "2026-07-07",
        "203.76",
        false);
    line(
        CHICKEN_TWISTS,
        "Unknown:1",
        "Unknown",
        "2026-09-11",
        "chicken twists 50 pieces",
        "200",
        null,
        true);
    line(ROO_POPS, "Unknown:2", "Unknown", "2026-09-11", "roo pops 50 pieces", "75", null, false);
    line(
        UUID.randomUUID().toString(),
        "Unknown:1b",
        "Unknown",
        "2026-07-07",
        "2023 cotier serene",
        "203.76",
        null,
        false);
    String coles = UUID.randomUUID().toString();
    header(
        coles,
        UUID.randomUUID().toString(),
        "274758141",
        "Coles",
        "274758141",
        "1989-10-01",
        "24.82",
        false);
    line(
        UUID.randomUUID().toString(),
        "274758141:1",
        "274758141",
        "1989-10-01",
        "freddo",
        "50",
        null,
        false);
    line(
        UUID.randomUUID().toString(),
        "274758141:11",
        "274758141",
        "1989-10-01",
        "adjustment",
        "-25.18",
        null,
        false);
    UUID sophie = UUID.randomUUID();
    header(
        UUID.randomUUID().toString(),
        sophie.toString(),
        "name:sophie drodge::# 00226",
        "Sophie Drodge",
        "# 00226",
        "1989-10-01",
        "275",
        false);
    line(
        UUID.randomUUID().toString(),
        "name:sophie drodge::# 00226:x",
        "# 00226",
        "1989-10-01",
        "adjustment",
        "275",
        sophie,
        false);
    header(
        UUID.randomUUID().toString(),
        UUID.randomUUID().toString(),
        "name:cub::1",
        "CUB",
        "1",
        "2026-11-01",
        "10",
        false);
    line(
        UUID.randomUUID().toString(), "name:cub::1:x", "1", "2026-11-01", "keg", "10", null, false);
  }

  @Test
  void holdsPlaceholderDatedInvoicesAndSplitsDogStreetOutOfTheMergedIdentityOnce() {
    migrate();
    migrate();

    assertThat(
            jdbc.queryForList(
                "select supplier_name from canonical_invoice where superseded_at is null order by supplier_name",
                String.class))
        .containsExactly("CUB", "Dog Street", "Garagiste Vintners");
    assertThat(
            jdbc.queryForObject(
                "select logical_entity_id from canonical_invoice where supplier_name='Dog Street' and superseded_at is null",
                UUID.class))
        .isEqualTo(DOG_STREET_INVOICE);
    assertThat(
            jdbc.queryForObject(
                "select sum(line_total) from canonical_invoice_line where superseded_at is null and invoice_logical_id=?",
                BigDecimal.class,
                DOG_STREET_INVOICE))
        .isEqualByComparingTo("275");
    assertThat(
            jdbc.queryForList(
                "select product_name_key from canonical_invoice_line where superseded_at is null and invoice_number='Unknown' and invoice_logical_id is null",
                String.class))
        .containsExactly("2023 cotier serene");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_invoice_line where superseded_at is null and invoice_date < '2020-01-01'",
                Integer.class))
        .isZero();
    assertThat(
            jdbc.queryForList(
                "select detail from invoice_ingest_flag where flag_type='INVOICE_HELD_FOR_REVIEW' order by detail",
                String.class))
        .containsExactly(
            "Coles: invoice date 1989-10-01 is before 2020-01-01 (placeholder)",
            "Dog Street: invoice number 'Unknown' is a placeholder; the invoice is still published but its identity needs review",
            "Garagiste Vintners: invoice number 'Unknown' is a placeholder; the invoice is still published but its identity needs review",
            "Sophie Drodge: invoice date 1989-10-01 is before 2020-01-01 (placeholder)");
  }

  @Test
  void migrationLineRefsMatchWhatTheCsvPathDerives() {
    String csv =
        "Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineUnitCostExTax,LineTotalExTax\n"
            + "Unknown,Dog Street,11/9/2026,PDF_1346F148AB1854,Chicken twists 50 pieces,4,50.00,200.00\n"
            + "Unknown,Dog Street,11/9/2026,PDF_1346F148ABC9E4,Roo pops 50 pieces,1,75.00,75.00";
    CtInvoice invoice =
        new CtInvoiceCsvParser().parse(csv.getBytes(StandardCharsets.UTF_8)).invoices().getFirst();
    List<String> refs =
        CtbInvoiceInputs.lines(invoice, raw).stream()
            .map(line -> "name:dog street::Unknown:" + line.sourceRecordRef())
            .toList();

    assertThat(refs)
        .containsExactly(
            "name:dog street::Unknown:cd5323d7c5e521a2b503727689fd4272822674b3e05e68c0ddea91bab15c4549",
            "name:dog street::Unknown:40e9a9ee79ba199feb412b844389fcd71b89c7ebe27a26728822cdd83868b62f");
    assertThat(
            refs.stream()
                .map(
                    ref ->
                        UUID.nameUUIDFromBytes(
                                ("invoice-line:" + ref).getBytes(StandardCharsets.UTF_8))
                            .toString())
                .toList())
        .containsExactly(
            "fe050e5f-78f8-3f3e-a2c2-371bfc05fdd8", "d8829237-236c-3aef-9b1c-02efd03169f0");
    assertThat(DOG_STREET_INVOICE.toString()).isEqualTo("e6f48cb7-6611-37d4-9538-998f4388e309");
  }

  private void migrate() {
    new ResourceDatabasePopulator(new ClassPathResource(MIGRATION)).execute(dataSource);
  }

  private void header(
      String id,
      String logicalId,
      String ref,
      String supplier,
      String number,
      String date,
      String amount,
      boolean superseded) {
    jdbc.update(
        "insert into canonical_invoice (id, logical_entity_id, source_system, source_record_ref, raw_record_id, supplier_name, invoice_number, invoice_date, total_amount, amount_ex_tax, valid_from, recorded_at, superseded_at) values (?::uuid, ?::uuid, 'CTB', ?, ?, ?, ?, ?::date, ?::numeric, ?::numeric, now(), now(), case when ? then now() end)",
        id,
        logicalId,
        ref,
        raw,
        supplier,
        number,
        date,
        amount,
        amount,
        superseded);
  }

  private void line(
      String id,
      String ref,
      String number,
      String date,
      String product,
      String total,
      UUID invoiceId,
      boolean superseded) {
    jdbc.update(
        "insert into canonical_invoice_line (id, logical_entity_id, source_system, source_record_ref, raw_record_id, invoice_number, invoice_date, product_name_key, line_total, invoice_logical_id, valid_from, recorded_at, superseded_at) values (?::uuid, gen_random_uuid(), 'CTB', ?, ?, ?, ?::date, ?, ?::numeric, ?, now(), now(), case when ? then now() end)",
        id,
        ref,
        raw,
        number,
        date,
        product,
        total,
        invoiceId,
        superseded);
  }
}
