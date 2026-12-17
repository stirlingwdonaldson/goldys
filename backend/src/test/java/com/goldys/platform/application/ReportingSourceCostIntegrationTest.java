package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.ReportingSalesQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
@Transactional
class ReportingSourceCostIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired ReportingSalesQuery query;
  private final LocalDate date = LocalDate.parse("2026-10-26");

  @Test
  void sourceCostRequiresMatchingSelectedSourceAndScopeAndPreservesRefundSigns() {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','cost-regression','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?,?,1,'test',now())",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64));
    row(raw, "valid", 2, 20, 2, 4, 0, 1);
    row(raw, "refund", -2, -20, 2, -4, 0, 1);
    row(raw, "zero placeholder", 2, 20, 0, 0, 0, 1);
    row(raw, "inconsistent", 2, 20, 2, 8, 0, 1);
    row(raw, "no tax", 2, 20, 2, 4, 0, null);
    row(raw, "no site", 2, 20, 2, 4, null, 1);
    row(raw, "gross mismatch", 2, 20, 2, 4, 0, 1);
    row(raw, "quantity mismatch", 2, 20, 2, 4, 0, 1);
    row(raw, "different source", 2, 20, 2, 4, 0, 1);
    row(raw, "wrong sign", 2, -20, 2, 4, 0, 1);
    row(raw, "no cost", 2, 20, null, null, 0, 1);
    jdbc.update(
        "update resolved_product_sales set amount=21 where product_name_key='gross mismatch'");
    jdbc.update(
        "update resolved_product_sales set quantity_sold=3 where product_name_key='quantity mismatch'");
    jdbc.update(
        "update resolved_product_sales set authoritative_source='LIGHTSPEED' where product_name_key='different source'");
    var costs = new HashMap<String, ReportingSalesQuery.Sale>();
    query.salesWithCosts(date, date).forEach(s -> costs.put(s.name(), s));
    assertThat(costs.get("valid").knownCost()).isEqualByComparingTo("4");
    assertThat(costs.get("refund").knownCost()).isEqualByComparingTo("-4");
    assertThat(costs.get("valid").costedLines()).isEqualTo(1);
    for (String name :
        List.of(
            "zero placeholder",
            "inconsistent",
            "no tax",
            "no site",
            "gross mismatch",
            "quantity mismatch",
            "different source",
            "wrong sign",
            "no cost")) {
      assertThat(costs.get(name).knownCost()).as(name).isNull();
      assertThat(costs.get(name).costedLines()).as(name).isZero();
    }
    assertThat(query.sales(date, date)).allMatch(s -> s.knownCost() == null);
  }

  @Test
  void dateBoundedFunctionsMatchTheUnboundedViewsAtEveryRange() {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','bounded-equality','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?,?,1,'test',now())",
        raw,
        run,
        new byte[] {1},
        "1".repeat(64));
    for (int offset = -1; offset <= 1; offset++) {
      LocalDate day = date.plusDays(offset);
      row(raw, day, "lager", 2, 20, 2, 4, 0, 1);
      row(raw, day, "no tax", 2, 20, 2, 4, 0, null);
      row(raw, day, "no site", 2, 20, 2, 4, null, 1);
      row(raw, day, "no cost", 2, 20, null, null, 0, 1);
    }
    jdbc.update(
        """
        insert into source_product_sale_fact(id,logical_entity_id,source_system,source_record_ref,trading_date,
          stock_code,quantity_sold,amount,tax_amount,product_name,site_number,raw_record_id,valid_from,recorded_at)
        values (gen_random_uuid(),gen_random_uuid(),'CTB','lager second site',?,'code',1,10,1,'Lager',1,?,now(),now())
        """,
        date,
        raw);
    jdbc.update(
        "update resolved_product_sales set authoritative_source='LIGHTSPEED' where product_name_key='no cost' and trading_date=?",
        date);
    jdbc.update(
        """
        insert into canonical_sale_item(id,logical_entity_id,source_system,source_record_ref,trading_date,
          item_name,quantity_sold,amount,total_tax,site_number,raw_record_id,valid_from,recorded_at)
        values (gen_random_uuid(),gen_random_uuid(),'LIGHTSPEED','bounded-ls',?,'No Cost',2,20,2,1,?,now(),now())
        """,
        date,
        raw);
    jdbc.update(
        """
        insert into product_reporting_mapping(scope,source_system,entity_key,effective_from,sales_nature,
          stock_bucket,item_role,business_area,lifecycle,reason,actor)
        values ('CTB_PRODUCT','CTB','site:0:code:4:code',?,'BEVERAGE','UNKNOWN','UNKNOWN','UNKNOWN','UNKNOWN','test','test'),
               ('PRODUCT_NAME','RESOLVED','no site',?,'FOOD','UNKNOWN','UNKNOWN','UNKNOWN','UNKNOWN','test','test')
        """,
        date,
        date.minusDays(1));
    for (var range :
        List.of(
            List.of(date, date),
            List.of(date.minusDays(1), date),
            List.of(date.plusDays(1), date.plusDays(7)),
            List.of(date.minusDays(30), date.plusDays(30)),
            List.of(date.plusDays(5), date.plusDays(9)))) {
      LocalDate from = range.get(0), to = range.get(1);
      for (String view : List.of("resolved_reporting_sales", "resolved_reporting_cost")) {
        Integer viewRows =
            jdbc.queryForObject(
                "select count(*) from " + view + " where trading_date between ? and ?",
                Integer.class,
                from,
                to);
        Integer differences =
            jdbc.queryForObject(
                "select count(*) from ((select * from "
                    + view
                    + " where trading_date between ? and ? except all select * from "
                    + view
                    + "_between(?, ?)) union all (select * from "
                    + view
                    + "_between(?, ?) except all select * from "
                    + view
                    + " where trading_date between ? and ?)) d",
                Integer.class,
                from,
                to,
                from,
                to,
                from,
                to,
                from,
                to);
        assertThat(differences).as(view + " " + range).isZero();
        if (from.equals(date) && to.equals(date)) assertThat(viewRows).as(view).isPositive();
      }
    }
  }

  private void row(
      UUID raw,
      String name,
      int qty,
      int amount,
      Integer unit,
      Integer cost,
      Integer site,
      Integer tax) {
    row(raw, date, name, qty, amount, unit, cost, site, tax);
  }

  private void row(
      UUID raw,
      LocalDate day,
      String name,
      int qty,
      int amount,
      Integer unit,
      Integer cost,
      Integer site,
      Integer tax) {
    jdbc.update(
        """
      insert into source_product_sale_fact(id,logical_entity_id,source_system,source_record_ref,trading_date,stock_code,
        cost_per_unit,total_food_cost,quantity_sold,amount,tax_amount,product_name,site_number,raw_record_id,valid_from,recorded_at)
      values (?,?,'CTB',?,?,'code',?,?,?,?,?,?,?,?,now(),now())
      """,
        UUID.randomUUID(),
        UUID.randomUUID(),
        name + ":" + day,
        day,
        unit,
        cost,
        qty,
        amount,
        tax,
        name,
        site,
        raw);
    jdbc.update(
        """
      insert into resolved_product_sales(trading_date,product_name_key,quantity_sold,amount,resolution_type,authoritative_source,has_conflict,resolved_at)
      values (?,?,?,?,'single','CTB',false,now())
      """,
        day,
        name,
        qty,
        amount);
  }
}
