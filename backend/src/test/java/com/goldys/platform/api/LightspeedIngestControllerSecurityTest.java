package com.goldys.platform.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.config.SecurityConfig;
import com.goldys.platform.connectors.lightspeed.LightspeedAllSalesIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedDeletedSaleIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedPaymentIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedProductIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedSaleItemIngestService;
import com.goldys.platform.connectors.lightspeed.LightspeedZReportIngestService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(LightspeedIngestController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = "lightspeed.webhook-token=test-token")
class LightspeedIngestControllerSecurityTest {

  @Autowired MockMvc mvc;

  @MockitoBean LightspeedAllSalesIngestService allSalesIngestService;
  @MockitoBean LightspeedIngestService ingestService;
  @MockitoBean LightspeedPaymentIngestService paymentIngestService;
  @MockitoBean LightspeedDeletedSaleIngestService deletedSaleIngestService;
  @MockitoBean LightspeedSaleItemIngestService saleItemIngestService;
  @MockitoBean LightspeedProductIngestService productIngestService;
  @MockitoBean LightspeedZReportIngestService zReportIngestService;

  @Test
  void bodylessWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed")).andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessProductWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-products")).andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessZReportWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-zreport")).andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessPaymentsWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-payments")).andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessDeletedSalesWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-deleted-sales"))
        .andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessSaleItemsWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-sale-items")).andExpect(status().is4xxClientError());
  }

  @Test
  void bodylessAllSalesWebhookPostIsRejectedNotRedirected() throws Exception {
    mvc.perform(post("/api/ingest/lightspeed-all-sales")).andExpect(status().is4xxClientError());
  }
}
