package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class LightspeedProductIngestService {
  private final IngestionService ingestion;
  private final IngestionProcessing processing;

  public LightspeedProductIngestService(IngestionService ingestion) {
    this.ingestion = ingestion;
    this.processing = IngestionProcessing.forPush(ingestion);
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
    processing.parse(
        rawId,
        () -> {
          throw new ConnectorFetchException(
              "UNVERIFIED_PRODUCT_REPORT_SCOPE",
              "Product report period and site are unverified; establish scope from retained source evidence before publication");
        });
  }
}
