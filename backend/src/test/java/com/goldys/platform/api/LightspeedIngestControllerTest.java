package com.goldys.platform.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.connectors.lightspeed.LightspeedAllSalesIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedDeletedSaleIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedPaymentIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedProductIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedSaleItemIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedZReportIngestService;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(LightspeedIngestController.class)
@AutoConfigureMockMvc(addFilters = false)
@TestPropertySource(properties = "lightspeed.webhook-token=test-token")
class LightspeedIngestControllerTest {

  @Autowired MockMvc mvc;

  @MockitoBean LightspeedAllSalesIngestService allSalesIngestService;
  @MockitoBean LightspeedIngestService ingestService;
  @MockitoBean LightspeedPaymentIngestService paymentIngestService;
  @MockitoBean LightspeedDeletedSaleIngestService deletedSaleIngestService;
  @MockitoBean LightspeedSaleItemIngestService saleItemIngestService;
  @MockitoBean LightspeedProductIngestService productIngestService;
  @MockitoBean LightspeedZReportIngestService zReportIngestService;

  @Test
  void queryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void missingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void productQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-products?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void productMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-products")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void zReportQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-zreport?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void zReportMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-zreport")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void paymentsQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-payments?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void paymentsMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-payments")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void deletedSalesQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-deleted-sales?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void deletedSalesMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-deleted-sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void saleItemsQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-sale-items?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void saleItemsMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-sale-items")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void allSalesQueryParamTokenIsAccepted() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-all-sales?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void allSalesMissingTokenIsRejected() throws Exception {
    mvc.perform(
            post("/api/ingest/lightspeed-all-sales")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void retainedClassifiedRejectionIsAcceptedSoTheSchedulerDoesNotRedeliver() throws Exception {
    doThrow(new ConnectorFetchException("UNSAFE_REPORT_GRAIN", "Unsafe join"))
        .when(saleItemIngestService)
        .ingest(any());
    mvc.perform(
            post("/api/ingest/lightspeed-sale-items?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted())
        .andExpect(jsonPath("$.code").value("UNSAFE_REPORT_GRAIN"));
    doThrow(new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Missing amount"))
        .when(paymentIngestService)
        .ingest(any());
    mvc.perform(
            post("/api/ingest/lightspeed-payments?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isAccepted())
        .andExpect(jsonPath("$.code").value("CONNECTOR_SCHEMA_MISMATCH"));
  }

  @Test
  void unclassifiedFailureKeepsItsErrorStatus() throws Exception {
    doThrow(new IllegalArgumentException("bad")).when(deletedSaleIngestService).ingest(any());
    mvc.perform(
            post("/api/ingest/lightspeed-deleted-sales?token=test-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isBadRequest());
  }
}
