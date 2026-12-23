package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import com.goldys.platform.ingestion.port.IngestionSink;
import java.io.IOException;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class CtbClient {
  static final String SALE_ITEMS_SEARCH_TYPE = "-1";
  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final Logger log = LoggerFactory.getLogger(CtbClient.class);

  private final String baseUrl;
  private final HttpClient http;

  public CtbClient(String baseUrl) {
    this.baseUrl = baseUrl;
    this.http =
        HttpClient.newBuilder()
            .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
            .connectTimeout(java.time.Duration.ofSeconds(20))
            .build();
  }

  public void login(String email, String password) {
    get("/Default/Home2");
    String body = post("/Account/Login", form("userEmail", email, "userPassword", password)).body();
    if (!isSuccess(body)) {
      throw new ConnectorFetchException("CONNECTOR_AUTH_FAILED", "CTB login failed");
    }
  }

  static boolean isSuccess(String body) {
    return isSuccess(parse(body));
  }

  private static boolean isSuccess(JsonNode json) {
    JsonNode topIsSuccess = json.get("IsSuccess");
    if (topIsSuccess != null && topIsSuccess.isBoolean()) {
      return topIsSuccess.asBoolean();
    }
    JsonNode nestedIsSuccess = json.path("message").get("IsSuccess");
    if (nestedIsSuccess != null && nestedIsSuccess.isBoolean()) {
      return nestedIsSuccess.asBoolean();
    }
    return true;
  }

  static boolean isPermissionDenied(String body) {
    return body != null && body.toLowerCase(Locale.ROOT).contains("you don't have authority");
  }

  public CtbPage searchRevenues(int start, int limit) {
    return page("Revenue/SearchRevenues", post("/Revenue/SearchRevenues", pagedForm(start, limit)));
  }

  public CtbPage searchSaleItems(String fromDate, String toDate, int start, int limit) {
    return page(
        "Sale/SearchSaleItemsByDateRange",
        post(
            "/Sale/SearchSaleItemsByDateRange",
            form(
                "fromDate",
                fromDate,
                "toDate",
                toDate,
                "searchType",
                SALE_ITEMS_SEARCH_TYPE,
                "start",
                String.valueOf(start),
                "limit",
                String.valueOf(limit))));
  }

  public CtbPage searchInvoices(int start, int limit) {
    return page("Invoice/SearchInvoices", post("/Invoice/SearchInvoices", pagedForm(start, limit)));
  }

  public CtbPage searchDistinctSaleItemsForLinking(int start, int limit) {
    return page(
        "Sale/SearchDistinctSaleItemsForLinkingWithRecipes",
        post(
            "/Sale/SearchDistinctSaleItemsForLinkingWithRecipes",
            form("start", String.valueOf(start), "limit", String.valueOf(limit))));
  }

  public CtbPage getAllRecipes() {
    return page("RecipeBook/GetAllRecipes", post("/RecipeBook/GetAllRecipes", ""));
  }

  public RecipeResponse getRecipeList() {
    return recipeResponse("RecipeBook/GetAllRecipes", post("/RecipeBook/GetAllRecipes", ""));
  }

  public RecipeResponse getRecipeDefinition(int recipeId) {
    return recipeResponse(
        "RecipeBook/GetRecipeByRecipeId",
        post("/RecipeBook/GetRecipeByRecipeId", form("recipeId", String.valueOf(recipeId))));
  }

  public RecipeResponse getRecipeDirectStocks(int recipeId) {
    return recipeResponse(
        "RecipeBook/GetRecipeDetailByRecipeId",
        post("/RecipeBook/GetRecipeDetailByRecipeId", form("recipeId", String.valueOf(recipeId))));
  }

  public RecipeResponse getRecipeUsages(int recipeId) {
    return recipeResponse(
        "RecipeBook/GetIngredientFromExistingRecipesByRecipeId",
        post(
            "/RecipeBook/GetIngredientFromExistingRecipesByRecipeId",
            form("recipeId", String.valueOf(recipeId))));
  }

  public RecipeResponse getRecipeSection(int recipeId, String section) {
    String endpoint = CtbRecipeRefresh.sectionEndpoint(section);
    String body = form("recipeId", String.valueOf(recipeId));
    if (section.equals("EQUIPMENT")) body += "&" + form("keyword", "", "start", "0", "limit", "50");
    else if (section.equals("DIETARY") || section.equals("ALLERGENS"))
      body += "&" + form("isSortByName", "true");
    else if (!section.equals("NUTRITION") && !section.equals("INGREDIENT_METHODS"))
      body += "&" + form("recipeFactType", section);
    return recipeResponse(endpoint, post(endpoint, body));
  }

  public RecipeResponse getRecipeEquipmentOptions() {
    return recipeResponse(
        "Equipment/SearchEquipments",
        post("/Equipment/SearchEquipments", form("keyword", "", "start", "0", "limit", "1000")));
  }

  public RecipeResponse getRecipeFolder(int folderId) {
    return recipeResponse(
        "RecipeFolder/GetTreeItemsUnderRecipeFolder",
        post(
            "/RecipeFolder/GetTreeItemsUnderRecipeFolder",
            form(
                "recipeFolderId",
                String.valueOf(folderId),
                "recipeName",
                "",
                "searchType",
                "-1",
                "regionId",
                "-1",
                "recipeStatus",
                "",
                "outletId",
                "-1",
                "belongToOutletId",
                "-1",
                "requisitionOrderSupplierId",
                "-1",
                "onlyCountableOnStocktakeRecipes",
                "false",
                "isShowCheckbox",
                "false",
                "isShowLeafCheckbox",
                "false")));
  }

  public CtbPage searchStocks(int start, int limit) {
    return page("Stock/SearchStocks", post("/Stock/SearchStocks", pagedForm(start, limit)));
  }

  public CtbPage getAllSuppliers() {
    return page("Supplier/GetAllSuppliers", post("/Supplier/GetAllSuppliers", ""));
  }

  public CtbPage searchStocktakes(int start, int limit) {
    return page(
        "Stocktake/SearchStocktakes", post("/Stocktake/SearchStocktakes", pagedForm(start, limit)));
  }

  public CtbPage searchWastageRecords(int start, int limit) {
    return page(
        "WastageRecord/SearchWastageRecords",
        post("/WastageRecord/SearchWastageRecords", pagedForm(start, limit)));
  }

  public CtbPage searchStockOrders(int start, int limit) {
    return page(
        "StockOrder/SearchStockOrders",
        post("/StockOrder/SearchStockOrders", pagedForm(start, limit)));
  }

  public CtbPage getStatements(String startDate, String endDate) {
    return page(
        "ProformaInvoice/SearchStatement",
        post(
            "/ProformaInvoice/SearchStatement",
            form("keyword", "", "startDate", startDate, "endDate", endDate)));
  }

  public CtbPage getStocktakeDetail(int stocktakeId, int start, int limit) {
    return page(
        "Stocktake/GetStocktakeDetailByStocktakeId",
        post(
            "/Stocktake/GetStocktakeDetailByStocktakeId",
            form(
                "stocktakeId",
                String.valueOf(stocktakeId),
                "start",
                String.valueOf(start),
                "limit",
                String.valueOf(limit),
                "isDisplayAll",
                "true")));
  }

  public CtbPage getVarianceReport(
      java.time.LocalDate openingStocktake,
      java.time.LocalDate closingStocktake,
      int start,
      int limit) {
    return page(
        "Sale/GetVarianceReportData",
        post(
            "/Sale/GetVarianceReportData",
            form(
                "stocktakeStartDate",
                openingStocktake.toString(),
                "stocktakeEndDate",
                closingStocktake.toString(),
                "stockSupplierGroupNames",
                "[]",
                "varianceValueType",
                "NONE",
                "stockCategoryId",
                "",
                "isNotIncludingSubRecipeIngredient",
                "false",
                "isNotIncludingNonFoodItem",
                "false",
                "isIncludeRecipeIngredientWastage",
                "true",
                "isGroupByBaseProduct",
                "true",
                "requestNewDataset",
                String.valueOf(start == 0),
                "start",
                String.valueOf(start),
                "limit",
                String.valueOf(limit))));
  }

  public CtbPage getWastageRecordDetail(int wastageRecordId, int start, int limit) {
    return page(
        "WastageRecord/GetWastageRecordDetailByWastageRecordId",
        post(
            "/WastageRecord/GetWastageRecordDetailByWastageRecordId",
            form(
                "start",
                String.valueOf(start),
                "limit",
                String.valueOf(limit),
                "wastageRecordId",
                String.valueOf(wastageRecordId))));
  }

  public CtbPage getIngredientsIncludingSubRecipeIngredients(int recipeId) {
    return page(
        "RecipeBook/GetIngredientsIncludingSubRecipeIngredients",
        post(
            "/RecipeBook/GetIngredientsIncludingSubRecipeIngredients",
            form("recipeId", String.valueOf(recipeId))));
  }

  public CtbPage getSelectedRecipeFullRecords(String recipeIdsJson) {
    return page(
        "RecipeBook/GetSelectedRecipeFullRecords",
        post(
            "/RecipeBook/GetSelectedRecipeFullRecords",
            form("recipeIds", recipeIdsJson, "recipeFolderIds", "[]")));
  }

  public CtbPage getAllDepartments() {
    return page(
        "BusinessDepartmentActivity/GetAllDepartments",
        post("/BusinessDepartmentActivity/GetAllDepartments", ""));
  }

  public CtbPage getAllActivities() {
    return page(
        "BusinessDepartmentActivity/GetAllActivities",
        post("/BusinessDepartmentActivity/GetAllActivities", ""));
  }

  public CtbPage getAllStockCategories() {
    return page(
        "StockCategory/GetAllStockCategories", post("/StockCategory/GetAllStockCategories", ""));
  }

  public CtbPage getAllUoms() {
    return page("UnitOfMeasurement/GetAllUOMs", post("/UnitOfMeasurement/GetAllUOMs", ""));
  }

  public CtbPage getAllSupplierMeasurements() {
    return page(
        "UnitOfMeasurement/GetAllDistinctSupplierMeasurements",
        post("/UnitOfMeasurement/GetAllDistinctSupplierMeasurements", ""));
  }

  public CtbPage getAllMeasurementConversions() {
    return page(
        "MeasurementConversion/GetAllMeasurementConversions",
        post("/MeasurementConversion/GetAllMeasurementConversions", ""));
  }

  private CtbPage page(String action, Response response) {
    return new CtbPage(action, response);
  }

  private static int validatePage(String action, Response response) {
    String body = response.body();
    if (isPermissionDenied(body)) {
      throw new ConnectorFetchException(
          "CONNECTOR_PERMISSION_DENIED", "CTB permission denied: " + action);
    }
    if (response.status() >= 400)
      throw new ConnectorFetchException(
          "CONNECTOR_FETCH_FAILED", "CTB " + action + " failed (HTTP " + response.status() + ")");
    JsonNode json = parse(action, response);
    if (!isSuccess(json)) {
      throw new ConnectorFetchException(
          "CONNECTOR_FETCH_FAILED", "CTB " + action + " failed (HTTP " + response.status() + ")");
    }
    if (action.equals("Revenue/SearchRevenues")
        && (!json.path("data").isArray()
            || !json.path("totalCount").isIntegralNumber()
            || !json.path("totalCount").canConvertToInt()
            || json.path("totalCount").intValue() < 0))
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Invalid CTB revenue data or pagination metadata");
    int total = json.path("totalCount").asInt(json.path("data").size());
    if ((action.equals("Sale/SearchDistinctSaleItemsForLinkingWithRecipes")
            || action.equals("Sale/SearchSaleItemsByDateRange")
            || action.equals("Stocktake/SearchStocktakes")
            || action.equals("Sale/GetVarianceReportData")
            || action.equals("StockOrder/SearchStockOrders")
            || action.equals("Stocktake/GetStocktakeDetailByStocktakeId")
            || action.equals("WastageRecord/SearchWastageRecords")
            || action.equals("WastageRecord/GetWastageRecordDetailByWastageRecordId"))
        && (!json.path("totalCount").isIntegralNumber()
            || !json.path("totalCount").canConvertToInt()
            || json.path("totalCount").asInt() < 0)) total = -1;
    return total;
  }

  static String nonJsonDetail(String action, int status, String contentType, String body) {
    int length = body == null ? 0 : body.length();
    return "Non-JSON CTB response from "
        + action
        + " (HTTP "
        + status
        + ", "
        + contentType
        + ", "
        + length
        + " chars)";
  }

  private String get(String path) {
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(baseUrl + path))
            .timeout(java.time.Duration.ofSeconds(45))
            .header("Accept", "text/html,application/xhtml+xml")
            .GET()
            .build();
    try {
      return new String(send(request).body(), StandardCharsets.UTF_8);
    } catch (IOException e) {
      throw new ConnectorFetchException("CONNECTOR_FETCH_FAILED", "CTB request failed: " + path, e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ConnectorFetchException("CONNECTOR_FETCH_FAILED", "Interrupted: " + path, e);
    }
  }

  private Response post(String path, String form) {
    String body = requestBody(form);
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(baseUrl + path))
            .timeout(java.time.Duration.ofSeconds(45))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .header("X-Requested-With", "XMLHttpRequest")
            .header("Accept", "application/json, text/javascript, */*")
            .header("Referer", baseUrl + "/Default/Home2")
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
    try {
      HttpResponse<byte[]> response = send(request);
      return new Response(
          response.body(),
          response.statusCode(),
          response.headers().firstValue("content-type").orElse(""));
    } catch (IOException e) {
      throw new ConnectorFetchException("CONNECTOR_FETCH_FAILED", "CTB request failed: " + path, e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ConnectorFetchException("CONNECTOR_FETCH_FAILED", "Interrupted: " + path, e);
    }
  }

  private HttpResponse<byte[]> send(HttpRequest request) throws IOException, InterruptedException {
    for (int attempt = 1; ; attempt++) {
      try {
        return http.send(request, HttpResponse.BodyHandlers.ofByteArray());
      } catch (IOException e) {
        if (attempt == 3) throw e;
      }
      log.warn(
          "Retrying temporary CTB request failure: {} (attempt {})",
          request.uri().getPath(),
          attempt);
      Thread.sleep(1000L * attempt);
    }
  }

  private RecipeResponse recipeResponse(String action, Response response) {
    return new RecipeResponse(response.bytes(), response.status(), response.contentType());
  }

  public record RecipeResponse(byte[] bytes, int status, String contentType) {
    public RecipeResponse {
      bytes = bytes.clone();
    }

    public RecipeResponse(String json, int status) {
      this(json.getBytes(StandardCharsets.UTF_8), status, "application/json");
    }

    @Override
    public byte[] bytes() {
      return bytes.clone();
    }

    public String json() {
      return new String(bytes, StandardCharsets.UTF_8);
    }
  }

  record Response(byte[] bytes, int status, String contentType) {
    String body() {
      return new String(bytes, StandardCharsets.UTF_8);
    }
  }

  static String requestBody(String form) {
    return form == null || form.isEmpty() ? "keyword=" : form;
  }

  private static String pagedForm(int start, int limit) {
    return form("keyword", "", "start", String.valueOf(start), "limit", String.valueOf(limit));
  }

  private static String form(String... kv) {
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < kv.length; i += 2) {
      if (i > 0) sb.append('&');
      sb.append(URLEncoder.encode(kv[i], StandardCharsets.UTF_8));
      sb.append('=');
      sb.append(URLEncoder.encode(kv[i + 1], StandardCharsets.UTF_8));
    }
    return sb.toString();
  }

  private static JsonNode parse(String action, Response response) {
    try {

      String decoded =
          StandardCharsets.UTF_8
              .newDecoder()
              .onMalformedInput(java.nio.charset.CodingErrorAction.REPORT)
              .onUnmappableCharacter(java.nio.charset.CodingErrorAction.REPORT)
              .decode(java.nio.ByteBuffer.wrap(response.bytes()))
              .toString();
      if (decoded.startsWith("\uFEFF")) decoded = decoded.substring(1);
      JsonNode tree = MAPPER.readTree(decoded);
      if (tree == null || tree.isNull() || tree.isMissingNode())
        throw new IOException("empty response");
      return tree;
    } catch (IOException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          nonJsonDetail(action, response.status(), response.contentType(), response.body()));
    }
  }

  private static JsonNode parse(String body) {
    try {
      return MAPPER.readTree(body);
    } catch (IOException e) {
      throw new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Non-JSON CTB response", e);
    }
  }

  public static final class CtbPage {
    private final String action;
    private final Response response;
    private final Integer fixtureTotal;

    private CtbPage(String action, Response response) {
      this.action = action;
      this.response = response;
      this.fixtureTotal = null;
    }

    public CtbPage(String json, int totalCount) {
      this.action = "fixture";
      this.response = new Response(json.getBytes(StandardCharsets.UTF_8), 200, "application/json");
      this.fixtureTotal = totalCount;
    }

    public byte[] bytes() {
      return response.bytes().clone();
    }

    public String json() {
      totalCount();
      return response.body();
    }

    public int totalCount() {
      return fixtureTotal == null ? validatePage(action, response) : fixtureTotal;
    }

    public UUID persist(IngestionSink sink, String fetcher, String ref) {
      UUID rawId =
          sink.accept(
              new FetchedPayload(
                  FetchMethod.API,
                  response.contentType(),
                  bytes(),
                  StandardCharsets.UTF_8.name(),
                  fetcher,
                  ref));
      try {
        totalCount();
      } catch (ConnectorFetchException e) {
        throw new ConnectorFetchException(
            e.failureType(),
            "CTB response validation failed; raw record " + rawId,
            null,
            java.util.List.of(rawId));
      }
      return rawId;
    }
  }
}
