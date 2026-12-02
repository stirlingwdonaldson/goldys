package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.SourceProductRankingQuery;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedSourceProductRankingQuery implements SourceProductRankingQuery {
  private final JdbcTemplate jdbc;

  public ResolvedSourceProductRankingQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Result rank(Selection selection) {
    return read(selection, selection.limit(), (long) selection.page() * selection.limit(), false);
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Result export(Selection selection) {
    return read(selection, 20001, 0, true);
  }

  private Result read(Selection selection, int limit, long offset, boolean allGroups) {
    // Only fixed source SQL fragments are selected; names remain bound literal substrings.
    String population =
        selection.source() == Source.LIGHTSPEED
            ? """
        select jsonb_build_array(site_number,product_number,sku,item_name,category_name)::text identity,
          item_name name,trading_date,quantity_sold units,amount gross,
          case when total_tax is not null and quantity_sold is not null and amount*quantity_sold>=0 and amount*total_tax>=0 and abs(total_tax)<=abs(amount) then amount-total_tax end net
        from resolved_sale_line where source_system='LIGHTSPEED'
        """
            : """
        select jsonb_build_array(p.product_name_key)::text identity,p.product_name_key name,
          p.trading_date,p.quantity_sold units,p.amount gross,case when p.quantity_sold is not null and p.amount*p.quantity_sold>=0 and p.amount*(p.amount-r.net_amount)>=0
          and abs(p.amount-r.net_amount)<=abs(p.amount) then r.net_amount end net
        from resolved_product_sales p left join resolved_product_ranking_basis r
          on r.trading_date=p.trading_date and r.product_name_key=p.product_name_key
        where p.authoritative_source='CTB'
        """;
    String cte =
        "with observations as ("
            + population
            + """
        ), selected as (select * from observations where trading_date between ? and ?
          and (?::text is null or position(lower(?) in lower(coalesce(name,'')))>0)),
        grouped as (select identity,name,
          case when count(units)=count(*) then sum(units) end units,
          case when count(gross)=count(*) then sum(gross) end gross,
          case when count(net)=count(*) then sum(net) end net,
          count(distinct trading_date) days,count(*) observations
          from selected group by identity,name)
        """;
    Object[] args = {selection.from(), selection.to(), selection.name(), selection.name()};
    var metadata =
        jdbc.queryForMap(
            cte
                + """
        select (select count(*) from grouped) groups,
          count(distinct trading_date) days, count(*) observations,
          count(net)=count(*) and count(*)>0 net_supported from selected
        """,
            args);
    if (allGroups && ((Number) metadata.get("groups")).longValue() > 20000)
      throw new IllegalArgumentException(
          "Export exceeds 20,000 source groups; narrow the range or name filter");
    Basis basis =
        Boolean.TRUE.equals(metadata.get("net_supported"))
            ? Basis.NET_REVENUE
            : Basis.GROSS_REVENUE;
    String measure = basis == Basis.NET_REVENUE ? "net" : "gross";
    String sort = selection.order() == Order.SIGNED_UNITS ? "units" : measure;
    var items =
        jdbc.query(
            cte
                + "select *,"
                + measure
                + " revenue from grouped order by "
                + sort
                + " desc nulls last,identity collate \"C\" limit ? offset ?",
            (rs, i) ->
                new Item(
                    rs.getString("identity"),
                    rs.getString("name"),
                    rs.getBigDecimal("units"),
                    rs.getBigDecimal("revenue"),
                    rs.getLong("days"),
                    rs.getLong("observations")),
            selection.from(),
            selection.to(),
            selection.name(),
            selection.name(),
            limit,
            offset);
    return new Result(
        selection,
        java.time.Instant.now(),
        basis,
        items,
        ((Number) metadata.get("groups")).longValue(),
        ((Number) metadata.get("days")).longValue(),
        allGroups,
        List.of(
            "Source: "
                + selection.source()
                + "; ranked by "
                + selection.order()
                + "; revenue basis "
                + basis
                + ". No other source is added.",
            "Recorded observations only; full-period coverage is unverified. Partial history can change rank; an absent product or date is not zero sales.",
            "Current-day requests may still be receiving source records; an observed date does not certify whole-day coverage.",
            "Signed units include returns; modifiers and source identities remain separate. Unknown operands remain unavailable.",
            selection.source() == Source.LIGHTSPEED
                ? "Identity: source site, product number, SKU, name and category. Source adjustments are already reflected; no second adjustment applied."
                : "Identity: selected CTB product/day name alias; native products sharing an alias cannot be distinguished. Only dates selected as CTB are included.",
            basis == Basis.GROSS_REVENUE
                ? "Tax is not supported for every selected observation: the whole ranking uses gross revenue, never a mixture of net and gross."
                : "Net revenue is supported for every selected observation; source completeness remains unverified."));
  }
}
