package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ActualCogsQuery;
import com.goldys.platform.semantic.RecipeMetricsQuery;
import com.goldys.platform.semantic.StockCoverQuery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.TreeSet;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedStockCoverQuery implements StockCoverQuery {
  static final double MIN_LINE_SHARE = 0.8;
  static final double MIN_VALUE_SHARE = 0.5;
  private static final int TYPICAL_COUNT_WINDOW_DAYS = 120;
  static final BigDecimal MAX_SERVE_BASE_VOLUME = new BigDecimal("3");

  private final JdbcTemplate jdbc;
  private final RecipeMetricsQuery recipes;

  public ResolvedStockCoverQuery(JdbcTemplate jdbc, RecipeMetricsQuery recipes) {
    this.jdbc = jdbc;
    this.recipes = recipes;
  }

  private record StockLine(
      String stockCode,
      String description,
      String supplierName,
      BigDecimal packSize,
      String packUnit,
      BigDecimal costPerPack,
      BigDecimal packsPerServe,
      BigDecimal pouredPacksPerServe) {}

  private static final class Accumulator {
    final StockLine stock;
    final Map<LocalDate, BigDecimal> packs = new TreeMap<>();
    final Map<LocalDate, BigDecimal> poured = new TreeMap<>();
    final Map<LocalDate, Map<String, BigDecimal>> serves = new TreeMap<>();

    Accumulator(StockLine stock) {
      this.stock = stock;
    }
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StockUsage usage(LocalDate from, LocalDate to) {
    Map<Integer, List<StockLine>> stocksByRecipe = recipeStocks();
    var links =
        jdbc.query(
            "select sale_item_stock_description, recipe_id, is_recipe_active"
                + " from resolved_sale_recipe_link",
            (rs, row) ->
                new SaleRecipeMatcher.Link(
                    rs.getString("sale_item_stock_description"),
                    rs.getInt("recipe_id"),
                    rs.getObject("is_recipe_active", Boolean.class)));
    var matcher = new SaleRecipeMatcher(recipes.costing(), links);
    Map<String, List<StockLine>> stocksByItem = new HashMap<>();
    Map<String, Accumulator> byCode = new LinkedHashMap<>();
    var tradingDates = new TreeSet<LocalDate>();
    Map<LocalDate, BigDecimal> serves = new TreeMap<>();
    Map<LocalDate, BigDecimal> converted = new TreeMap<>();
    jdbc.query(
        """
        select trading_date, item_name, sum(quantity_sold) as quantity
        from resolved_sale_line
        where trading_date between ? and ? and quantity_sold is not null
        group by trading_date, item_name
        """,
        rs -> {
          LocalDate date = rs.getObject("trading_date", LocalDate.class);
          String name = rs.getString("item_name");
          BigDecimal quantity = rs.getBigDecimal("quantity");
          tradingDates.add(date);
          serves.merge(date, quantity, BigDecimal::add);
          List<StockLine> lines =
              stocksByItem.computeIfAbsent(
                  name == null ? "" : name,
                  n -> {
                    var recipe = matcher.match(n).recipe();
                    return recipe == null
                        ? List.of()
                        : stocksByRecipe.getOrDefault(recipe.recipeId(), List.of());
                  });
          if (lines.isEmpty()) return;
          converted.merge(date, quantity, BigDecimal::add);
          for (StockLine line : lines) {
            Accumulator acc = byCode.computeIfAbsent(line.stockCode(), c -> new Accumulator(line));
            acc.packs.merge(date, quantity.multiply(line.packsPerServe()), BigDecimal::add);
            acc.poured.merge(date, quantity.multiply(line.pouredPacksPerServe()), BigDecimal::add);
            acc.serves
                .computeIfAbsent(date, d -> new HashMap<>())
                .merge(name, quantity, BigDecimal::add);
          }
        },
        from,
        to);
    List<StockItemUsage> items = new ArrayList<>();
    for (Accumulator acc : byCode.values()) {
      items.add(
          new StockItemUsage(
              acc.stock.stockCode(),
              acc.stock.description(),
              acc.stock.supplierName(),
              acc.stock.packSize(),
              acc.stock.packUnit(),
              acc.stock.costPerPack(),
              StockPackConversion.baseVolumePerPack(acc.stock.packSize(), acc.stock.packUnit()),
              StockPackConversion.baseUnit(acc.stock.packUnit()),
              acc.packs,
              acc.poured,
              acc.serves));
    }
    return new StockUsage(tradingDates, items, serves, converted);
  }

  private Map<Integer, List<StockLine>> recipeStocks() {
    Map<Integer, Map<String, StockLine>> byRecipe = new HashMap<>();
    jdbc.query(
        """
        select d.recipe_id, s->>'stockCode' as stock_code, s->>'description' as description,
               s->>'supplierName' as supplier_name, (s->>'quantity')::numeric as quantity,
               s->>'unit' as unit, (s->>'stockPackSize')::numeric as pack_size,
               s->>'stockUnit' as pack_unit, (s->>'costPerPack')::numeric as cost_per_pack,
               (s->>'usablePercent')::numeric as usable_percent,
               (d.definition->'header'->>'portionCount')::numeric as portion_count,
               (d.definition->'header'->>'portionSize')::numeric as portion_size,
               d.definition->'header'->>'unit' as portion_unit
        from resolved_recipe_definition d
        cross join lateral jsonb_array_elements(coalesce(d.definition->'stocks', '[]'::jsonb)) s
        where coalesce((s->>'brokenLink')::boolean, false) = false
          and nullif(trim(s->>'stockCode'), '') is not null
        """,
        rs -> {
          BigDecimal portion =
              StockPackConversion.baseVolumePerPack(
                  rs.getBigDecimal("portion_size"), rs.getString("portion_unit"));
          if (portion != null && portion.compareTo(MAX_SERVE_BASE_VOLUME) > 0) return;
          BigDecimal portions = rs.getBigDecimal("portion_count");
          BigDecimal perRecipe =
              StockPackConversion.packsPerServe(
                  rs.getBigDecimal("quantity"),
                  rs.getString("unit"),
                  rs.getBigDecimal("pack_size"),
                  rs.getString("pack_unit"),
                  rs.getBigDecimal("usable_percent"));
          BigDecimal pouredPerRecipe =
              StockPackConversion.packsPerServe(
                  rs.getBigDecimal("quantity"),
                  rs.getString("unit"),
                  rs.getBigDecimal("pack_size"),
                  rs.getString("pack_unit"),
                  null);
          if (perRecipe == null || pouredPerRecipe == null) return;
          boolean perPortion = portions == null || portions.signum() <= 0;
          BigDecimal perServe =
              perPortion ? perRecipe : perRecipe.divide(portions, java.math.MathContext.DECIMAL64);
          BigDecimal pouredPerServe =
              perPortion
                  ? pouredPerRecipe
                  : pouredPerRecipe.divide(portions, java.math.MathContext.DECIMAL64);
          StockLine line =
              new StockLine(
                  rs.getString("stock_code").trim(),
                  rs.getString("description"),
                  rs.getString("supplier_name"),
                  rs.getBigDecimal("pack_size"),
                  rs.getString("pack_unit"),
                  rs.getBigDecimal("cost_per_pack"),
                  perServe,
                  pouredPerServe);
          byRecipe
              .computeIfAbsent(rs.getInt("recipe_id"), r -> new LinkedHashMap<>())
              .merge(
                  line.stockCode(),
                  line,
                  (a, b) ->
                      new StockLine(
                          a.stockCode(),
                          a.description(),
                          a.supplierName(),
                          a.packSize(),
                          a.packUnit(),
                          a.costPerPack(),
                          a.packsPerServe().add(b.packsPerServe()),
                          a.pouredPacksPerServe().add(b.pouredPacksPerServe())));
        });
    Map<Integer, List<StockLine>> result = new HashMap<>();
    byRecipe.forEach((id, lines) -> result.put(id, List.copyOf(lines.values())));
    return result;
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Optional<CountSnapshot> latestCompleteCount(LocalDate onOrBefore) {
    return completeCounts(onOrBefore.minusDays(TYPICAL_COUNT_WINDOW_DAYS), onOrBefore).stream()
        .reduce((first, second) -> second)
        .map(h -> new CountSnapshot(h.id(), h.date(), countLines(h.id())));
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Optional<CountSnapshot> earliestCompleteCount(LocalDate from, LocalDate onOrBefore) {
    return completeCounts(from, onOrBefore).stream()
        .findFirst()
        .map(h -> new CountSnapshot(h.id(), h.date(), countLines(h.id())));
  }

  private record CountHeader(int id, LocalDate date, int lines, BigDecimal value) {}

  private List<CountHeader> completeCounts(LocalDate from, LocalDate to) {
    List<CountHeader> headers =
        jdbc.query(
            """
            select s.stocktake_id, s.stocktake_date, l.line_count, l.known_value
            from canonical_stocktake s
            cross join lateral (
              select count(*) as line_count, sum(c.line_value) as known_value
              from canonical_stock_count c
              where c.source_system=s.source_system and c.stocktake_id=s.stocktake_id
                and c.superseded_at is null
            ) l
            where s.superseded_at is null and s.outlet_name = ? and s.stocktake_date between ? and ?
            order by s.stocktake_date, s.stocktake_id
            """,
            (rs, n) ->
                new CountHeader(
                    rs.getInt("stocktake_id"),
                    rs.getObject("stocktake_date", LocalDate.class),
                    rs.getInt("line_count"),
                    rs.getBigDecimal("known_value")),
            ActualCogsQuery.STOCKTAKE_OUTLET,
            from,
            to);
    Double typicalLines =
        median(headers.stream().filter(h -> h.lines() > 0).map(h -> (double) h.lines()).toList());
    Double typicalValue =
        median(
            headers.stream()
                .filter(h -> h.value() != null && h.value().signum() > 0)
                .map(h -> h.value().doubleValue())
                .toList());
    return headers.stream()
        .filter(h -> complete(h.lines(), h.value(), typicalLines, typicalValue))
        .toList();
  }

  static boolean complete(int lines, BigDecimal value, Double typicalLines, Double typicalValue) {
    if (lines == 0 || value == null || value.signum() <= 0) return false;
    if (typicalLines != null && lines < typicalLines * MIN_LINE_SHARE) return false;
    return typicalValue == null || value.doubleValue() >= typicalValue * MIN_VALUE_SHARE;
  }

  private Map<String, List<CountedLine>> countLines(int stocktakeId) {
    Map<String, List<CountedLine>> lines = new HashMap<>();
    jdbc.query(
        """
        select trim(stock_code) as stock_code, quantity_on_hand, unit_cost
        from canonical_stock_count
        where stocktake_id=? and superseded_at is null
          and nullif(trim(stock_code), '') is not null
        """,
        rs -> {
          lines
              .computeIfAbsent(rs.getString("stock_code"), c -> new ArrayList<>())
              .add(
                  new CountedLine(
                      rs.getBigDecimal("quantity_on_hand"), rs.getBigDecimal("unit_cost")));
        },
        stocktakeId);
    return lines;
  }

  @Override
  @Transactional(readOnly = true)
  public List<Receipt> receipts(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
        select trim(stock_code) as stock_code, invoice_date, quantity, unit_cost
        from canonical_invoice_line
        where superseded_at is null and valid_to is null
          and invoice_date between ? and ?
          and nullif(trim(stock_code), '') is not null
        order by invoice_date
        """,
        (rs, n) ->
            new Receipt(
                rs.getString("stock_code"),
                rs.getObject("invoice_date", LocalDate.class),
                rs.getBigDecimal("quantity"),
                rs.getBigDecimal("unit_cost")),
        from,
        to);
  }

  private static Double median(List<Double> values) {
    if (values.isEmpty()) return null;
    List<Double> sorted = values.stream().sorted().toList();
    int mid = sorted.size() / 2;
    return sorted.size() % 2 == 1 ? sorted.get(mid) : (sorted.get(mid - 1) + sorted.get(mid)) / 2;
  }
}
