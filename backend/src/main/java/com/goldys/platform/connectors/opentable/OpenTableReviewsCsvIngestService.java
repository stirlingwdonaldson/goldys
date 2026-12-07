package com.goldys.platform.connectors.opentable;

import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.canonical.ReviewInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class OpenTableReviewsCsvIngestService {
  private final IngestionService ingestion;
  private final OpenTableReviewsCsvParser parser;
  private final CanonicalReviewIngest reviewIngest;
  private final CanonicalGuestIngest guestIngest;

  public OpenTableReviewsCsvIngestService(
      IngestionService ingestion,
      OpenTableReviewsCsvParser parser,
      CanonicalReviewIngest reviewIngest,
      CanonicalGuestIngest guestIngest) {
    this.ingestion = ingestion;
    this.parser = parser;
    this.reviewIngest = reviewIngest;
    this.guestIngest = guestIngest;
  }

  public void ingest(byte[] csv) {
    UUID rawId =
        ingestion.ingestPushForProcessing(
            "OPENTABLE",
            "opentable-reviews",
            FetchMethod.FILE_EXPORT,
            "text/csv",
            csv,
            StandardCharsets.UTF_8.name(),
            "opentable-reviews");

    var processing = IngestionProcessing.forPush(ingestion);
    var rows = processing.parse(rawId, () -> parser.parse(csv));
    processing.canonicalize(
        rawId,
        rows,
        detail -> {
          if (detail.guestId() != null) {
            guestIngest.ensure(detail.guestId(), detail.guestName(), rawId);
          }
          reviewIngest.record(toInput(detail, rawId));
        });
  }

  private static ReviewInput toInput(OpenTableReviewDetail detail, UUID rawId) {
    return new ReviewInput(
        "OPENTABLE",
        detail.reviewId(),
        detail.source(),
        detail.reviewDate(),
        detail.visitDate(),
        detail.overallRating(),
        detail.foodRating(),
        detail.serviceRating(),
        detail.ambienceRating(),
        detail.valueRating(),
        detail.noiseLabel(),
        detail.wouldRecommend(),
        detail.comment(),
        detail.privateNote(),
        detail.tags(),
        detail.keywords(),
        detail.guestId(),
        detail.guestName(),
        rawId);
  }
}
