package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.ProductNameKey;
import com.goldys.platform.canonical.ProductSalesInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class LightspeedProductIngestService {

  private final IngestionService ingestion;
  private final IngestionProcessing processing;
  private final CanonicalProductSalesIngest canonical;
  private final LightspeedProductCsvParser parser;

  public LightspeedProductIngestService(
      IngestionService ingestion,
      CanonicalProductSalesIngest canonical,
      LightspeedProductCsvParser parser) {
    this.ingestion = ingestion;
    this.processing = IngestionProcessing.forPush(ingestion);
    this.canonical = canonical;
    this.parser = parser;
  }

  public void ingest(byte[] body) {
    UUID rawId =
        ingestion.ingestPushForProcessing(
            "LIGHTSPEED",
            "lightspeed-products",
            FetchMethod.FILE_EXPORT,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-products");

    LocalDate tradingDate = LocalDate.now();
    List<LightspeedProductSale> rows =
        processing.parse(rawId, () -> parser.parse(LightspeedEnvelope.csv(body), tradingDate));

    Map<String, ProductSalesInput> byProduct = new LinkedHashMap<>();
    for (LightspeedProductSale row : rows) {
      String key = ProductNameKey.normalize(row.productName());
      byProduct.merge(
          key,
          new ProductSalesInput(
              "LIGHTSPEED", tradingDate, key, row.quantitySold(), row.amount(), null, rawId),
          (a, b) ->
              new ProductSalesInput(
                  "LIGHTSPEED",
                  tradingDate,
                  key,
                  a.quantitySold().add(b.quantitySold()),
                  a.amount().add(b.amount()),
                  null,
                  rawId));
    }
    processing.canonicalize(rawId, byProduct.values(), canonical::record);
  }
}
