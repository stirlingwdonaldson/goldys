package com.goldys.platform.connectors.lightspeed;

import static com.goldys.platform.connectors.lightspeed.LightspeedHistoricalRepair.sha256;

import com.fasterxml.jackson.databind.JsonNode;
import com.goldys.platform.PlatformApplication;
import com.goldys.platform.canonical.*;
import com.goldys.platform.reconciliation.SaleItemProjector;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.boot.SpringApplication;
import org.springframework.jdbc.core.JdbcTemplate;

/** Separate local-only scenario for the 14 reviewed conflicts. Never an apply tool. */
public class RehearseCorrections extends RehearseHistory {
  static String text(JsonNode r,String field) {return r.path(field).isNull()?null:r.path(field).asText(null);}
  public static void main(String[] args) throws Exception {
    check(args.length==0,"No arguments accepted");
    var first=JSON.readTree(WORK.resolve("result.json").toFile());
    check(first.path("inserted").asInt()==369517 && first.path("retry_inserted").asInt()==0,"First scenario incomplete");
    var conflicts=JSON.readTree(Path.of("/tmp/goldys-history-comparison-20261126/current-conflicts.json").toFile());
    check(conflicts.size()==14,"Conflict scope changed");
    var baseline=new HashMap<String,JsonNode>();
    for(String line:Files.readAllLines(WORK.resolve("baseline.ndjson"))) {
      var r=JSON.readTree(line);baseline.put(r.path("source_record_ref").asText(),r);
    }
    var proposed=new HashMap<String,com.goldys.platform.canonical.SaleItemInput>();
    var parser=new LightspeedSaleItemCsvParser();
    var rows=new HashMap<String,LightspeedSaleItem>();var rawById=new HashMap<String,UUID>();
    for(var files=first.path("source_sha256").fields();files.hasNext();) {
      var f=files.next();byte[] bytes=Files.readAllBytes(SOURCE.resolve(f.getKey()));
      check(sha256(bytes).equals(f.getValue().asText()),"Source hash changed");
      UUID raw=UUID.fromString(first.path("raw_ids_local_only").path(f.getKey()).asText());
      for(var r:parser.parse(bytes)){rows.put(r.receiptLineId(),r);rawById.put(r.receiptLineId(),raw);}
    }
    for(var conflict:conflicts) {
      String id=conflict.path("id").asText();var b=baseline.get(id);var fresh=rows.get(id);
      check(b!=null && fresh!=null,"Missing reviewed conflict");
      check(text(b,"sale_closed_time")==null,"Legacy exact time needs preservation support");
      check(text(b,"adjustment")==null,"Adjustment needs explicit preservation");
      proposed.put(id,new SaleItemInput("LIGHTSPEED",id,LocalDate.parse(text(b,"trading_date")),
        text(b,"sale_number"),text(b,"item_name"),text(b,"product_number"),text(b,"sku"),text(b,"category_name"),
        fresh.quantity(),fresh.amount(),JSON.convertValue(b.get("sold_price_inc_tax"),BigDecimal.class),fresh.totalTax(),JSON.convertValue(b.get("cost_inc_tax"),BigDecimal.class),
        text(b,"order_type"),text(b,"sale_type"),text(b,"staff_name"),text(b,"register_name"),text(b,"table_number"),
        rawById.get(id),null,b.path("site_number").isNull()?null:b.path("site_number").asLong(),
        text(b,"sale_closed_ten_minute_time")==null?null:LocalTime.parse(text(b,"sale_closed_ten_minute_time"))));
    }
    var app=new SpringApplication(PlatformApplication.class);
    app.addInitializers(ctx -> ctx.addBeanFactoryPostProcessor(factory -> {
      var registry=(BeanDefinitionRegistry)factory;
      if(registry.containsBeanDefinition("startupProjectionSeeder"))registry.removeBeanDefinition("startupProjectionSeeder");
      String key="org.springframework.context.annotation.internalScheduledAnnotationProcessor";
      if(registry.containsBeanDefinition(key))registry.removeBeanDefinition(key);
    }));
    try(var ctx=app.run("--spring.datasource.url=jdbc:postgresql://127.0.0.1:54339/history_rehearsal",
      "--spring.datasource.username=rehearsal","--spring.datasource.password=rehearsal_local_only",
      "--server.address=127.0.0.1","--server.port=0","--logging.level.com.goldys.platform=WARN",
      "--sentry.dsn=","--spring.ai.model.chat=none","--tanda.sync-enabled=false",
      "--app.scheduling.ctb.enabled=false","--ctb.sftp.enabled=false","--ctb.recipes.enabled=false")) {
      var jdbc=ctx.getBean(JdbcTemplate.class);
      check(jdbc.queryForObject("select current_database()",String.class).equals("history_rehearsal"),"Not rehearsal database");
      check(jdbc.queryForObject("select count(*) from canonical_sale_item",Long.class)==411260,"Unexpected starting versions");
      var service=ctx.getBean(CanonicalSaleItemIngest.class);
      for(var input:proposed.values()) {
        check(jdbc.queryForObject("select count(*) from canonical_sale_item c join rehearsal_baseline b using(id) where c.source_record_ref=? and c.superseded_at is null and to_jsonb(c)=to_jsonb(b)",Long.class,input.receiptLineId())==1,"Stale correction baseline");
        service.record(input);
      }
      check(jdbc.queryForObject("select count(*) from canonical_sale_item",Long.class)==411274,"Corrections did not create 14 versions");
      for(var input:proposed.values())service.record(input);
      check(jdbc.queryForObject("select count(*) from canonical_sale_item",Long.class)==411274,"Corrections not idempotent");
      check(jdbc.queryForObject("select count(*) from canonical_sale_item where superseded_at is null",Long.class)==411260,"Current count changed");
      check(jdbc.queryForObject("select count(*) from rehearsal_baseline b join canonical_sale_item c using(id) where (to_jsonb(b)-'superseded_at')<>(to_jsonb(c)-'superseded_at')",Long.class)==0,"Old facts mutated");
      String mask="ARRAY['id','valid_from','recorded_at','raw_record_id','quantity_sold','amount','total_tax']";
      check(jdbc.queryForObject("select count(*) from rehearsal_baseline b join canonical_sale_item c on c.source_record_ref=b.source_record_ref and c.superseded_at is null where (to_jsonb(b)-"+mask+")<>(to_jsonb(c)-"+mask+")",Long.class)==0,"Existing metadata changed");
      var projector=ctx.getBean(SaleItemProjector.class);
      for(var day:proposed.values().stream().map(SaleItemInput::tradingDate).distinct().toList())projector.recompute(day);
      var result=new LinkedHashMap<String,Object>();
      result.put("corrected",14);result.put("retry_new_versions",0);result.put("metadata_preserved",true);
      result.put("annual",jdbc.queryForList("select sum(quantity_sold) quantity,sum(amount) amount,sum(total_tax) tax from canonical_sale_item where trading_date between '2025-01-01' and '2025-12-31' and superseded_at is null"));
      result.put("projected",jdbc.queryForList("select sum(quantity) quantity,sum(amount) amount from resolved_sale_item_day where trading_date between '2025-01-01' and '2025-12-31'"));
      var history=ctx.getBean(com.goldys.platform.semantic.MerchandiseHistoryQuery.class);
      var page=history.products(LocalDate.of(2025,1,1),LocalDate.of(2025,12,31),"parma",0,200);
      check(!page.hasMore(),"Unexpected incomplete historical query");
      var byName=new TreeMap<String,BigDecimal>();
      for(var product:page.items())byName.merge(product.name(),product.quantity(),BigDecimal::add);
      check(byName.get("Parma").compareTo(new BigDecimal("11000"))==0,"Historical Parma total differs");
      check(byName.get("Chicken Parma").compareTo(new BigDecimal("4986"))==0,"Historical chicken total differs");
      check(byName.get("Eggplant Parma").compareTo(new BigDecimal("3262"))==0,"Historical eggplant total differs");
      result.put("semantic_parma_quantities",byName);
      result.put("semantic_product_groups",page.matchingGroups());
      Files.writeString(WORK.resolve("correction-result.json"),JSON.writerWithDefaultPrettyPrinter().writeValueAsString(result));
      System.out.println("CORRECTION REHEARSAL COMPLETE: 14 new versions, retry unchanged, metadata preserved");
    }
  }
}
