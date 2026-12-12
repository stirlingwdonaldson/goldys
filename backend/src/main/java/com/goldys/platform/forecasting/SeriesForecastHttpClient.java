package com.goldys.platform.forecasting;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.springframework.stereotype.Component;

/** Calls the TimesFM service's {@code /forecast/series} endpoint. */
@Component
public class SeriesForecastHttpClient implements SeriesForecastClient {
  private static final Duration READ_TIMEOUT = Duration.ofMinutes(5);

  private final String baseUrl;
  private final ObjectMapper mapper;
  private final HttpClient http;

  public SeriesForecastHttpClient(TimesFmProperties properties, ObjectMapper mapper) {
    this.baseUrl = properties.baseUrl();
    this.mapper = mapper;
    this.http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  }

  @Override
  public Response forecast(Request request) {
    String body;
    try {
      body = mapper.writeValueAsString(request);
    } catch (IOException e) {
      throw new ForecastModelException("Failed to build the series forecasting request", e);
    }
    HttpRequest httpRequest =
        HttpRequest.newBuilder(URI.create(baseUrl + "/forecast/series"))
            .header("Content-Type", "application/json")
            .header("Accept", "application/json")
            .timeout(READ_TIMEOUT)
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
    HttpResponse<String> response;
    try {
      response = http.send(httpRequest, HttpResponse.BodyHandlers.ofString());
    } catch (IOException e) {
      throw new ForecastModelException("forecasting service request failed", e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ForecastModelException("Interrupted while calling the forecasting service", e);
    }
    if (response.statusCode() < 200 || response.statusCode() >= 300)
      throw new ForecastModelException(
          "forecasting service returned HTTP " + response.statusCode());
    try {
      return mapper.readValue(response.body(), Response.class);
    } catch (IOException | IllegalArgumentException e) {
      throw new ForecastModelException("forecasting service returned an unparseable response", e);
    }
  }
}
