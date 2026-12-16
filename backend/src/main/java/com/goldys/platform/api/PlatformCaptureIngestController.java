package com.goldys.platform.api;

import com.goldys.platform.connectors.portal.PlatformCaptureIngestService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ingest")
public class PlatformCaptureIngestController {
  private final PlatformCaptureIngestService ingestService;
  private final String token;

  public PlatformCaptureIngestController(
      PlatformCaptureIngestService ingestService,
      @Value("${platform-scraper.token:}") String token) {
    this.ingestService = ingestService;
    this.token = token;
  }

  @PostMapping("/platform-figures")
  ResponseEntity<Void> platformFigures(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String provided) {
    if (!tokenValid(provided)) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    if (body == null || body.length == 0) return ResponseEntity.badRequest().build();
    try {
      ingestService.ingest(body);
    } catch (ConnectorFetchException e) {
      return ResponseEntity.unprocessableEntity().build();
    }
    return ResponseEntity.accepted().build();
  }

  private boolean tokenValid(String candidate) {
    if (token == null || token.isBlank()) return false;
    return MessageDigest.isEqual(
        token.getBytes(StandardCharsets.UTF_8),
        (candidate == null ? "" : candidate).getBytes(StandardCharsets.UTF_8));
  }
}
