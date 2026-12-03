package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class CtbRawCaptureTest {
  @org.junit.jupiter.api.Test
  void utf8BomRemainsSupportedWithoutChangingRetainedBytes() throws Exception {
    byte[] bytes = "\uFEFF{\"data\":[]}".getBytes(StandardCharsets.UTF_8);
    var server = com.sun.net.httpserver.HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/RecipeBook/GetAllRecipes",
        exchange -> {
          exchange.sendResponseHeaders(200, bytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bytes);
          }
        });
    server.start();
    try {
      var client = new CtbClient("http://127.0.0.1:" + server.getAddress().getPort());
      var page = client.getAllRecipes();
      UUID id = UUID.randomUUID();
      assertThat(
              page.persist(
                  payload -> {
                    assertThat(payload.bytes()).containsExactly(bytes);
                    return id;
                  },
                  "ctb-recipes",
                  null))
          .isEqualTo(id);
      assertThat(page.totalCount()).isZero();
      assertThat(page.bytes()).containsExactly(bytes);
    } finally {
      server.stop(0);
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"malformed", "envelope", "encoding", "http", "empty", "utf16"})
  void rejectedResponsesRetainExactBytesAndOnlyExposeRawReference(String kind) throws Exception {
    byte[] bytes =
        switch (kind) {
          case "malformed" -> "{PRIVATE_SOURCE_MARKER".getBytes(StandardCharsets.UTF_8);
          case "envelope" ->
              "{\"IsSuccess\":false,\"Info\":\"PRIVATE_SOURCE_MARKER\"}"
                  .getBytes(StandardCharsets.UTF_8);
          case "encoding" ->
              new byte[] {'{', '"', 'x', '"', ':', '"', (byte) 0xc3, (byte) 0x28, '"', '}'};
          case "empty" -> new byte[0];
          case "utf16" -> "{\"data\":[]}".getBytes(StandardCharsets.UTF_16);
          default -> "PRIVATE_SOURCE_MARKER".getBytes(StandardCharsets.UTF_8);
        };
    var server = com.sun.net.httpserver.HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/RecipeBook/GetAllRecipes",
        exchange -> {
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(kind.equals("http") ? 503 : 200, bytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bytes);
          }
        });
    server.start();
    var logger = (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(CtbClient.class);
    var logs =
        new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
    logs.start();
    logger.addAppender(logs);
    try {
      CtbClient client = new CtbClient("http://127.0.0.1:" + server.getAddress().getPort());
      var page = client.getAllRecipes();
      var captured = new ArrayList<FetchedPayload>();
      UUID rawId = UUID.randomUUID();
      assertThatThrownBy(
              () ->
                  page.persist(
                      payload -> {
                        captured.add(payload);
                        return rawId;
                      },
                      "ctb-recipes",
                      null))
          .isInstanceOf(ConnectorFetchException.class)
          .hasMessageContaining(rawId.toString())
          .hasFieldOrPropertyWithValue("retainedRawIds", java.util.List.of(rawId))
          .hasMessageNotContaining("PRIVATE_SOURCE_MARKER")
          .hasNoCause();
      assertThat(captured).hasSize(1);
      assertThat(captured.getFirst().bytes()).containsExactly(bytes);
      assertThat(page.bytes()).containsExactly(bytes);
      assertThat(logs.list)
          .allSatisfy(
              event ->
                  assertThat(event.getFormattedMessage()).doesNotContain("PRIVATE_SOURCE_MARKER"));
    } finally {
      logger.detachAppender(logs);
      logs.stop();
      server.stop(0);
    }
  }
}
