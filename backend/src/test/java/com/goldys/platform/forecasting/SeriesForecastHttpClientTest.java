package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class SeriesForecastHttpClientTest {
  private static final ObjectMapper MAPPER =
      new ObjectMapper()
          .registerModule(new JavaTimeModule())
          .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

  @Test
  void sendsSeriesWithMissingDaysAndParsesQuantilesAndWarnings() throws Exception {
    AtomicReference<String> body = new AtomicReference<>();
    HttpServer server =
        server(
            200,
            "{\"modelVersion\":\"sales-share-1\",\"series\":["
                + "{\"key\":\"87882\",\"dates\":[\"2026-12-12\"],"
                + "\"quantiles\":{\"0.1\":[1.5],\"0.5\":[2.25],\"0.9\":[3.0]},\"warning\":null},"
                + "{\"key\":\"NEW\",\"dates\":[],\"quantiles\":{},"
                + "\"warning\":\"insufficient history: 3 days (need 28)\"}]}",
            body);
    try {
      var client = client(server);
      var response =
          client.forecast(
              new SeriesForecastClient.Request(
                  List.of(LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 11)),
                  Arrays.asList(new BigDecimal("9000"), null),
                  List.of(
                      new SeriesForecastClient.SalesDay(
                          LocalDate.of(2026, 12, 12), new BigDecimal("48000"))),
                  List.of(
                      new SeriesForecastClient.Series(
                          "87882", Arrays.asList(new BigDecimal("2.5"), null))),
                  1));

      JsonNode sent = MAPPER.readTree(body.get());
      assertThat(sent.at("/dates/0").asText()).isEqualTo("2026-12-10");
      assertThat(sent.at("/net/1").isNull()).isTrue();
      assertThat(sent.at("/salesForecast/0/date").asText()).isEqualTo("2026-12-12");
      assertThat(sent.at("/salesForecast/0/median").asInt()).isEqualTo(48000);
      assertThat(sent.at("/series/0/values/1").isNull()).isTrue();
      assertThat(sent.get("horizon").asInt()).isEqualTo(1);
      assertThat(response.modelVersion()).isEqualTo("sales-share-1");
      var keg = response.series().getFirst();
      assertThat(keg.dates()).containsExactly(LocalDate.of(2026, 12, 12));
      assertThat(keg.quantiles().get("0.5").getFirst()).isEqualByComparingTo("2.25");
      assertThat(response.series().get(1).warning()).contains("insufficient history");
    } finally {
      server.stop(0);
    }
  }

  @Test
  void serviceErrorsBecomeForecastModelExceptions() throws Exception {
    HttpServer server = server(422, "{\"detail\":\"horizon\"}", new AtomicReference<>());
    try {
      var client = client(server);
      assertThatThrownBy(
              () ->
                  client.forecast(
                      new SeriesForecastClient.Request(
                          List.of(), List.of(), List.of(), List.of(), 15)))
          .isInstanceOf(ForecastModelException.class)
          .hasMessageContaining("HTTP 422");
    } finally {
      server.stop(0);
    }
  }

  private static HttpServer server(int status, String json, AtomicReference<String> body)
      throws Exception {
    HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
    server.createContext(
        "/forecast/series",
        exchange -> {
          body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
          byte[] response = json.getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(status, response.length);
          exchange.getResponseBody().write(response);
          exchange.close();
        });
    server.start();
    return server;
  }

  private static SeriesForecastHttpClient client(HttpServer server) {
    return new SeriesForecastHttpClient(
        new TimesFmProperties(true, "http://localhost:" + server.getAddress().getPort()), MAPPER);
  }
}
