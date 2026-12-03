package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.goldys.platform.ingestion.contract.ContractValidator;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;

class CtInvoiceCsvContractTest {

  private static final String CONTRACT = "connectors/ctb-invoice-csv.contract.json";

  private final CtInvoiceCsvParser parser = new CtInvoiceCsvParser();
  private final ContractValidator validator = new ContractValidator();
  private final ObjectMapper mapper =
      new ObjectMapper()
          .registerModule(new JavaTimeModule())
          .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

  private static String header() {
    return "Invoice,Supplier,SupplierCode,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax,InvoiceTotalExTax";
  }

  private static byte[] csv(String... rows) {
    return (header() + "\n" + String.join("\n", rows)).getBytes(StandardCharsets.UTF_8);
  }

  @Test
  void validInputParsesAndConforms() {
    ParseResult result =
        parser.parse(csv("INV-1,Bruno's,BRUNO,2026-09-20,STK-7,Beer,1 EACH,120.00,120.00"));

    assertThat(result.invoices()).hasSize(1);
    assertThat(result.unknownColumns()).isEmpty();
    assertThat(validator.validateOutput(CONTRACT, toJson(result.invoices().get(0)))).isEmpty();
  }

  @Test
  void missingRequiredColumnFails() {
    byte[] csv =
        "Invoice,Supplier,Date\nINV-1,Bruno's,2026-09-20\n".getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> parser.parse(csv))
        .isInstanceOf(ConnectorFetchException.class)
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
        .hasMessageContaining("Missing required column")
        .hasMessageContaining("StockCode");
  }

  @Test
  void unknownColumnSurfacesAsDrift() {
    byte[] csv =
        (header()
                + ",BrandNewColumn\nINV-1,Bruno's,BRUNO,2026-09-20,STK-7,Beer,1 EACH,120.00,120.00,x\n")
            .getBytes(StandardCharsets.UTF_8);

    ParseResult result = parser.parse(csv);
    assertThat(result.invoices()).hasSize(1);
    assertThat(result.unknownColumns()).contains("BrandNewColumn");
  }

  @Test
  void wrongNumericTypeFails() {
    byte[] csv =
        "Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
            .concat("INV-1,Bruno's,2026-09-20,STK-7,Beer,1 EACH,not-a-number\n")
            .getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> parser.parse(csv))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("Bad amount");
  }

  @Test
  void wrongDateTypeFails() {
    byte[] csv =
        "Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
            .concat("INV-1,Bruno's,not-a-date,STK-7,Beer,1 EACH,120.00\n")
            .getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> parser.parse(csv))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("Bad date");
  }

  @Test
  void headerOnlyDeliveryIsEmptyNotFailure() {
    ParseResult result = parser.parse(header().getBytes(StandardCharsets.UTF_8));
    assertThat(result.invoices()).isEmpty();
  }

  @Test
  void duplicateDeliveryIsIdempotent() {
    byte[] csv = csv("INV-1,Bruno's,BRUNO,2026-09-20,STK-7,Beer,1 EACH,120.00,120.00");
    List<CtInvoice> first = parser.parse(csv).invoices();
    List<CtInvoice> second = parser.parse(csv).invoices();
    assertThat(first).hasSize(1);
    assertThat(second.get(0).invoiceNumber()).isEqualTo(first.get(0).invoiceNumber());
    assertThat(second.get(0).lines()).hasSize(first.get(0).lines().size());
  }

  @Test
  void changedSourceSchemaFails() {
    byte[] csv =
        "InvoiceNo,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
            .concat("INV-1,Bruno's,2026-09-20,STK-7,Beer,1 EACH,120.00\n")
            .getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> parser.parse(csv))
        .isInstanceOf(ConnectorFetchException.class)
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
        .hasMessageContaining("Missing required column");
  }

  @Test
  void blankInvoiceNumberFails() {
    byte[] csv =
        "Invoice,Supplier,Date,StockCode,StockDescription,LineQuantity,LineTotalExTax\n"
            .concat(",Bruno's,2026-09-20,STK-7,Beer,1 EACH,120.00\n")
            .getBytes(StandardCharsets.UTF_8);

    assertThatThrownBy(() -> parser.parse(csv))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("Missing value for 'Invoice'");
  }

  @Test
  void unknownStaysNullAndZeroStaysZero() {
    ParseResult result =
        parser.parse(
            csv(
                "INV-1,Bruno's,BRUNO,2026-09-20,STK-7,Beer,1 EACH,120.00,120.00",
                "INV-2,Bruno's,BRUNO,2026-09-20,STK-8,Freebie,1 EACH,0.00,0.00"));
    CtInvoice invoice =
        result.invoices().stream()
            .filter(i -> i.invoiceNumber().equals("INV-1"))
            .findFirst()
            .orElseThrow();
    CtInvoiceLine line = invoice.lines().get(0);
    assertThat(line.lineTotalExTax()).isEqualByComparingTo("120.00");
    assertThat(line.unitCostExTax()).isNull();

    CtInvoice zero =
        result.invoices().stream()
            .filter(i -> i.invoiceNumber().equals("INV-2"))
            .findFirst()
            .orElseThrow();
    assertThat(zero.lines().get(0).lineTotalExTax()).isEqualByComparingTo("0.00");
  }

  @Test
  void outputConformsToPinnedContract() {
    ParseResult result =
        parser.parse(csv("INV-1,Bruno's,BRUNO,2026-09-20,STK-7,Beer,1 EACH,120.00,120.00"));
    JsonNode json = toJson(result.invoices().get(0));
    List<String> violations = validator.validateOutput(CONTRACT, json);
    assertThat(violations).isEmpty();
  }

  private JsonNode toJson(CtInvoice invoice) {
    return mapper.valueToTree(invoice);
  }
}
