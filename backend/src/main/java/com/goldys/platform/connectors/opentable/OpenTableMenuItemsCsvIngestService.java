package com.goldys.platform.connectors.opentable;

import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class OpenTableMenuItemsCsvIngestService {
  private final IngestionService ingestion;
  private final OpenTableMenuItemsCsvParser parser;

  public OpenTableMenuItemsCsvIngestService(
      IngestionService ingestion, OpenTableMenuItemsCsvParser parser) {
    this.ingestion = ingestion;
    this.parser = parser;
  }

  public void ingest(byte[] csv) {
    UUID rawId =
        ingestion.ingestPushForProcessing(
            "OPENTABLE",
            "opentable-menu-items",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            csv,
            StandardCharsets.UTF_8.name(),
            "opentable-menu-items");

    var rows = IngestionProcessing.forPush(ingestion).parse(rawId, () -> parser.parse(csv));
    ingestion.recordProcessingStage(
        rawId,
        IngestionStageKind.ENRICHED,
        rows.isEmpty() ? IngestionStageOutcome.EMPTY : IngestionStageOutcome.SUCCESS);
  }
}
