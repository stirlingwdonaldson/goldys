package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CtbClientTest {

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{}",
        "{\"totalCount\":null}",
        "{\"totalCount\":\"206\"}",
        "{\"totalCount\":2147483648}"
      })
  void saleItemMissingOrInvalidCountsCannotLookComplete(String body) throws Exception {
    var server =
        com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/Sale/SearchSaleItemsByDateRange",
        exchange -> {
          byte[] response = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, response.length);
          try (var out = exchange.getResponseBody()) {
            out.write(response);
          }
        });
    server.start();
    try {
      var client = new CtbClient("http://127.0.0.1:" + server.getAddress().getPort());
      assertThat(client.searchSaleItems("2026-09-05", "2026-09-05", 0, 200).totalCount())
          .isNegative();
    } finally {
      server.stop(0);
    }
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{}", "{\"totalCount\":null}", "{\"totalCount\":\"1\"}",
        "{\"totalCount\":1.5}", "{\"totalCount\":2147483648}", "{\"totalCount\":-1}"
      })
  void wasteAndStockOrderEndpointsRetainInvalidAdvertisedCountInsteadOfInferringCompletion(
      String body) throws Exception {
    var server =
        com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
    for (String action :
        java.util.List.of("SearchWastageRecords", "GetWastageRecordDetailByWastageRecordId")) {
      server.createContext(
          "/WastageRecord/" + action,
          exchange -> {
            byte[] response = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            try (var out = exchange.getResponseBody()) {
              out.write(response);
            }
          });
    }
    server.createContext(
        "/StockOrder/SearchStockOrders",
        exchange -> {
          byte[] response = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, response.length);
          try (var out = exchange.getResponseBody()) {
            out.write(response);
          }
        });
    server.start();
    try {
      var client = new CtbClient("http://127.0.0.1:" + server.getAddress().getPort());
      assertThat(client.searchWastageRecords(0, 200).totalCount()).isNegative();
      assertThat(client.getWastageRecordDetail(1, 0, 200).totalCount()).isNegative();
      assertThat(client.searchStockOrders(0, 200).totalCount()).isNegative();
    } finally {
      server.stop(0);
    }
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{}",
        "{\"data\":{}}",
        "{\"data\":[]}",
        "{\"data\":[],\"totalCount\":-1}",
        "{\"data\":[],\"totalCount\":\"0\"}",
        "{\"data\":[],\"totalCount\":2147483648}",
        "{\"data\":[],\"totalCount\":0}"
      })
  void revenueRequiresDatasetShapeAndCountAfterRetainingBytes(String body) throws Exception {
    var server =
        com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
    byte[] bytes = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
    server.createContext(
        "/Revenue/SearchRevenues",
        exchange -> {
          exchange.sendResponseHeaders(200, bytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bytes);
          }
        });
    server.start();
    try {
      var page =
          new CtbClient("http://127.0.0.1:" + server.getAddress().getPort()).searchRevenues(0, 200);
      var raw = java.util.UUID.randomUUID();
      com.goldys.platform.ingestion.port.IngestionSink sink =
          payload -> {
            assertThat(payload.bytes()).containsExactly(bytes);
            return raw;
          };
      if (body.equals("{\"data\":[],\"totalCount\":0}")) {
        assertThat(page.persist(sink, "ctb-revenue", null)).isEqualTo(raw);
        assertThat(page.totalCount()).isZero();
      } else {
        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> page.persist(sink, "ctb-revenue", null))
            .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
            .hasMessageContaining(raw.toString())
            .hasFieldOrPropertyWithValue("retainedRawIds", java.util.List.of(raw))
            .hasNoCause();
      }
    } finally {
      server.stop(0);
    }
  }

  @Test
  void loginUsesTopLevelIsSuccess() {
    assertThat(CtbClient.isSuccess("{\"IsSuccess\": true, \"AdditionalData\": {}}")).isTrue();
    assertThat(CtbClient.isSuccess("{\"IsSuccess\": false, \"Info\": \"bad credentials\"}"))
        .isFalse();
  }

  @Test
  void dataEndpointsUseNestedMessageIsSuccess() {
    assertThat(
            CtbClient.isSuccess(
                "{\"data\": [], \"totalCount\": 0, \"message\": {\"IsSuccess\": true}}"))
        .isTrue();
    assertThat(
            CtbClient.isSuccess(
                "{\"data\": [], \"totalCount\": 0, \"message\": {\"IsSuccess\": false}}"))
        .isFalse();
  }

  @Test
  void dataEndpointsSucceedOnDataWithoutAnyIsSuccessField() {
    assertThat(CtbClient.isSuccess("{\"data\": [{\"revenueId\": 1}], \"totalCount\": 1}")).isTrue();
  }

  @Test
  void permissionDeniedDetectsTheAuthorityHtmlInAJsonEnvelope() {
    String body =
        "{\"IsSuccess\":false,\"Info\":\"<p><b>You don't have authority to perform this action.</b></p>\","
            + "\"message\":{\"IsSuccess\":false,\"Info\":\"<p><b>You don't have authority to perform this action.</b></p>\"}}";
    assertThat(CtbClient.isPermissionDenied(body)).isTrue();
  }

  @Test
  void permissionDeniedDetectsABareHtmlDenialPage() {
    assertThat(
            CtbClient.isPermissionDenied(
                "<html><body><p><b>You don't have authority to perform this action.</b></p></body></html>"))
        .isTrue();
  }

  @Test
  void permissionDeniedIsFalseForNormalBodies() {
    assertThat(CtbClient.isPermissionDenied("{\"data\": [{\"revenueId\": 1}], \"totalCount\": 1}"))
        .isFalse();
    assertThat(CtbClient.isPermissionDenied(null)).isFalse();
    assertThat(CtbClient.isPermissionDenied("")).isFalse();
  }

  @Test
  void nonJsonDetailCarriesSafeMetadataWithoutBody() {
    String detail =
        CtbClient.nonJsonDetail(
            "RecipeBook/GetAllRecipes",
            302,
            "text/html; charset=utf-8",
            "<html><head><title>Object moved</title></head></html>");

    assertThat(detail).contains("RecipeBook/GetAllRecipes");
    assertThat(detail).contains("HTTP 302");
    assertThat(detail).contains("text/html");
    assertThat(detail).doesNotContain("<html>", "Object moved");
  }

  @Test
  void stocktakeDetailAsksForEveryLineNotTheDefaultList() throws Exception {
    var server =
        com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1", 0), 0);
    var sent = new java.util.concurrent.atomic.AtomicReference<String>();
    server.createContext(
        "/Stocktake/GetStocktakeDetailByStocktakeId",
        exchange -> {
          sent.set(
              new String(
                  exchange.getRequestBody().readAllBytes(),
                  java.nio.charset.StandardCharsets.UTF_8));
          byte[] response =
              "{\"data\":[],\"totalCount\":0}".getBytes(java.nio.charset.StandardCharsets.UTF_8);
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, response.length);
          try (var out = exchange.getResponseBody()) {
            out.write(response);
          }
        });
    server.start();
    try {
      new CtbClient("http://127.0.0.1:" + server.getAddress().getPort())
          .getStocktakeDetail(35, 200, 200);
    } finally {
      server.stop(0);
    }
    assertThat(sent.get().split("&"))
        .containsExactlyInAnyOrder("stocktakeId=35", "start=200", "limit=200", "isDisplayAll=true");
  }

  @Test
  void nonJsonDetailIsBoundedForALargeBody() {
    String detail = CtbClient.nonJsonDetail("X", 500, "text/html", "a".repeat(10_000));
    assertThat(detail.length()).isLessThan(400);
  }

  @Test
  void emptyRequestBodyIsReplacedSoIisDoesNotReturn411() {
    assertThat(CtbClient.requestBody("")).isEqualTo("keyword=");
    assertThat(CtbClient.requestBody(null)).isEqualTo("keyword=");
    assertThat(CtbClient.requestBody("keyword=&start=0&limit=200"))
        .isEqualTo("keyword=&start=0&limit=200");
  }
}
