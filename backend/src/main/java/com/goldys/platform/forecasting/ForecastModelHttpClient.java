package com.goldys.platform.forecasting;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ForecastModelHttpClient implements ForecastModelClient {

  private static final Duration READ_TIMEOUT = Duration.ofMinutes(5);

  private final String baseUrl;
  private final ObjectMapper mapper;
  private final HttpClient http;

  public ForecastModelHttpClient(TimesFmProperties properties, ObjectMapper mapper) {
    this.baseUrl = properties.baseUrl();
    this.mapper = mapper;
    this.http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
  }

  @Override
  public ForecastModelResponse forecast(ForecastModelRequest request) {
    HttpRequest httpRequest =
        HttpRequest.newBuilder(URI.create(baseUrl + "/forecast"))
            .header("Content-Type", "application/json")
            .header("Accept", "application/json")
            .timeout(READ_TIMEOUT)
            .POST(HttpRequest.BodyPublishers.ofString(serialize(request)))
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

    if (response.statusCode() < 200 || response.statusCode() >= 300) {
      throw new ForecastModelException(
          "forecasting service returned HTTP " + response.statusCode());
    }

    try {
      JsonNode root = mapper.readTree(response.body());
      List<ForecastModelResponse.Day> forecast =
          mapper.treeToValue(
              root.get("forecast"), new TypeReference<List<ForecastModelResponse.Day>>() {});
      List<String> warnings =
          mapper.treeToValue(root.get("warnings"), new TypeReference<List<String>>() {});
      return new ForecastModelResponse(forecast, warnings, root.path("modelVersion").asText(null));
    } catch (IOException | IllegalArgumentException e) {
      throw new ForecastModelException("forecasting service returned an unparseable response", e);
    }
  }

  private String serialize(ForecastModelRequest request) {
    try {
      ObjectNode body = mapper.createObjectNode();
      body.set("dates", mapper.valueToTree(request.dates()));
      body.set("net", mapper.valueToTree(request.net()));
      body.set("booked_covers", mapper.valueToTree(request.bookedCovers()));
      body.set("food", mapper.valueToTree(request.food()));
      body.set("bev", mapper.valueToTree(request.bev()));
      body.put("horizon", request.horizon());
      body.set("quantiles", mapper.valueToTree(request.quantiles()));
      if (request.pickupCurve() != null) {
        body.set("pickup_curve", mapper.valueToTree(request.pickupCurve()));
      }
      if (request.history() != null) {
        ObjectNode history = body.putObject("history");
        history.set("start", mapper.valueToTree(request.history().start()));
        history.set("net", mapper.valueToTree(request.history().net()));
        history.set("booked_by_lead", mapper.valueToTree(request.history().bookedByLead()));
      }
      return mapper.writeValueAsString(body);
    } catch (IOException e) {
      throw new ForecastModelException("Failed to build the forecasting request", e);
    }
  }
}
