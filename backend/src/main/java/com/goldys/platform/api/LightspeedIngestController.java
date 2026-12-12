package com.goldys.platform.api;

import com.goldys.platform.connectors.lightspeed.LightspeedAllSalesIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedDeletedSaleIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedPaymentIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedProductIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedSaleItemIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedZReportIngestService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ingest")
public class LightspeedIngestController {
  private final LightspeedAllSalesIngestService allSalesIngestService;
  private final LightspeedIngestService ingestService;
  private final LightspeedPaymentIngestService paymentIngestService;
  private final LightspeedDeletedSaleIngestService deletedSaleIngestService;
  private final LightspeedSaleItemIngestService saleItemIngestService;
  private final LightspeedProductIngestService productIngestService;
  private final LightspeedZReportIngestService zReportIngestService;
  private final String webhookToken;

  public LightspeedIngestController(
      LightspeedAllSalesIngestService allSalesIngestService,
      LightspeedIngestService ingestService,
      LightspeedPaymentIngestService paymentIngestService,
      LightspeedDeletedSaleIngestService deletedSaleIngestService,
      LightspeedSaleItemIngestService saleItemIngestService,
      LightspeedProductIngestService productIngestService,
      LightspeedZReportIngestService zReportIngestService,
      @Value("${lightspeed.webhook-token:}") String webhookToken) {
    this.allSalesIngestService = allSalesIngestService;
    this.ingestService = ingestService;
    this.paymentIngestService = paymentIngestService;
    this.deletedSaleIngestService = deletedSaleIngestService;
    this.saleItemIngestService = saleItemIngestService;
    this.productIngestService = productIngestService;
    this.zReportIngestService = zReportIngestService;
    this.webhookToken = webhookToken;
  }

  @PostMapping("/lightspeed")
  ResponseEntity<Void> lightspeed(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    ingestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-products")
  ResponseEntity<Void> lightspeedProducts(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    productIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-zreport")
  ResponseEntity<Void> lightspeedZReport(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    zReportIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-payments")
  ResponseEntity<Void> lightspeedPayments(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    paymentIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-deleted-sales")
  ResponseEntity<Void> lightspeedDeletedSales(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    deletedSaleIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-sale-items")
  ResponseEntity<Void> lightspeedSaleItems(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    saleItemIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/lightspeed-all-sales")
  ResponseEntity<Void> lightspeedAllSales(
      @RequestBody(required = false) byte[] body,
      @RequestHeader(value = "X-Webhook-Token", required = false) String token,
      @RequestParam(value = "token", required = false) String queryToken) {
    String provided = StringUtils.hasText(token) ? token : queryToken;
    if (!tokenValid(provided)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    allSalesIngestService.ingest(body == null ? new byte[0] : body);
    return ResponseEntity.accepted().build();
  }

  @ExceptionHandler(ConnectorFetchException.class)
  ResponseEntity<ApiErrorResponse> rejectedAfterRetention(
      ConnectorFetchException rejection, HttpServletRequest request) {
    return RetainedDeliveryRejection.accepted(rejection, request);
  }

  private boolean tokenValid(String token) {
    if (webhookToken == null || webhookToken.isBlank()) {
      return false;
    }
    return MessageDigest.isEqual(
        webhookToken.getBytes(StandardCharsets.UTF_8),
        (token == null ? "" : token).getBytes(StandardCharsets.UTF_8));
  }
}
