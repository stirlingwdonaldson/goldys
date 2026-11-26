package com.goldys.platform.connectors.lightspeed;

import static com.goldys.platform.connectors.lightspeed.LightspeedHistoricalRepair.sha256;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.PlatformApplication;
import com.goldys.platform.ingestion.*;
import com.goldys.platform.reconciliation.SaleItemProjector;
import jakarta.persistence.EntityManager;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;
import javax.sql.DataSource;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.boot.SpringApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Local-only rehearsal. Deliberately has no production URL or apply mode. */
public class RehearseHistory {
  static final Path WORK = Path.of("/tmp/goldys-history-rehearsal-20261126");
  static final Path SOURCE = Path.of("/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads");
  static final ObjectMapper JSON = new ObjectMapper();
  static void check(boolean ok, String message) { if (!ok) throw new IllegalStateException(message); }
  static int process(List<LightspeedSaleItem> rows,UUID raw,TransactionTemplate tx,
      EntityManager em,com.goldys.platform.canonical.CanonicalSaleItemIngest canonical) throws Exception {
    var tasks=new ArrayList<java.util.concurrent.Callable<Integer>>();
    for(int i=0;i<rows.size();i+=25) {
      var batch=rows.subList(i,Math.min(i+25,rows.size()));
      tasks.add(() -> tx.execute(status -> {
        int n=0;
        for(var row:batch)if(canonical.recordMissing(LightspeedSaleItemIngestService.input(row,raw)))n++;
        em.flush();em.clear();return n;
      }));
    }
    int total=0;
    try(var pool=java.util.concurrent.Executors.newFixedThreadPool(4)) {
      for(var future:pool.invokeAll(tasks))total+=future.get();
    }
    return total;
  }
  public static void main(String[] args) throws Exception {
    check(args.length == 0, "No arguments accepted; rehearsal only");
    var manifest = JSON.readTree(Path.of("/tmp/goldys-history-comparison-20261126/summary.json").toFile());
    var parser = new LightspeedSaleItemCsvParser();
    var allIds = new HashSet<String>();
    var dates = new TreeSet<LocalDate>();
    var rowsByFile = new LinkedHashMap<String,List<LightspeedSaleItem>>();
    var hashes = new TreeMap<String,String>();
    for (var f : manifest.path("source_files")) {
      String name=f.path("file").asText();
      check(name.matches("goldys-melbourne-sale-lines-(2025-\\d{2}|2023-12-31)\\.csv"), "Unexpected filename");
      byte[] bytes=Files.readAllBytes(SOURCE.resolve(name));
      String digest=sha256(bytes);
      check(digest.equals(f.path("sha256").asText()), "Source hash changed");
      hashes.put(name,digest);
      parser.requireReceiptLineGrain(bytes);
      var rows=parser.parse(bytes);
      check(rows.size()==f.path("rows").asInt(), "Row count changed");
      for (var row:rows) {
        check(allIds.add(row.receiptLineId()), "Duplicate identity; refuse to deduplicate");
        check(row.quantity()!=null && row.amount()!=null && row.totalTax()!=null, "Missing financial value");
        check(Long.valueOf(96181).equals(row.siteNumber()), "Unexpected site");
        dates.add(row.saleDate());
      }
      rowsByFile.put(name,rows);
    }
    check(allIds.size()==411260 && rowsByFile.size()==13, "Manifest scope changed");
    var app=new SpringApplication(PlatformApplication.class);
    // The normal application remains intact; scheduled source/projection jobs do not run here.
    app.addInitializers(ctx -> ctx.addBeanFactoryPostProcessor(factory -> {
      var registry=(BeanDefinitionRegistry)factory;
      if(registry.containsBeanDefinition("startupProjectionSeeder"))registry.removeBeanDefinition("startupProjectionSeeder");
      String scheduler="org.springframework.context.annotation.internalScheduledAnnotationProcessor";
      if(registry.containsBeanDefinition(scheduler))registry.removeBeanDefinition(scheduler);
    }));
    try(var ctx=app.run(
      "--spring.datasource.url=jdbc:postgresql://127.0.0.1:54339/history_rehearsal",
      "--spring.datasource.username=rehearsal", "--spring.datasource.password=rehearsal_local_only",
      "--server.address=127.0.0.1", "--server.port=0", "--logging.level.com.goldys.platform=WARN",
      "--sentry.dsn=", "--spring.ai.model.chat=none", "--tanda.sync-enabled=false",
      "--app.scheduling.ctb.enabled=false", "--ctb.sftp.enabled=false", "--ctb.recipes.enabled=false")) {
      var ds=ctx.getBean(DataSource.class);
      try(var c=ds.getConnection()) {
        check(c.getMetaData().getURL().equals("jdbc:postgresql://127.0.0.1:54339/history_rehearsal"), "Not rehearsal database");
      }
      var jdbc=new JdbcTemplate(ds);
      boolean resumed=jdbc.queryForObject("select to_regclass('rehearsal_baseline') is not null",Boolean.class);
      if(!resumed) {
      check(jdbc.queryForObject("select count(*) from canonical_sale_item",Long.class)==0, "Rehearsal requires empty database");
      // Only the private baseline fixture lacks copied raw payloads. New imports retain real bytes.
      jdbc.execute("ALTER TABLE canonical_sale_item DROP CONSTRAINT canonical_sale_item_raw_record_id_fkey");
      var baseline=Files.readAllLines(WORK.resolve("baseline.ndjson"));
      check(baseline.size()==41743, "Baseline count changed");
      for(int i=0;i<baseline.size();i+=500) {
        String json="["+String.join(",",baseline.subList(i,Math.min(i+500,baseline.size())))+"]";
        jdbc.update("insert into canonical_sale_item select * from json_populate_recordset(null::canonical_sale_item,?::json)",json);
      }
      jdbc.execute("ALTER TABLE canonical_sale_item ADD CONSTRAINT canonical_sale_item_raw_record_id_fkey FOREIGN KEY(raw_record_id) REFERENCES raw_record(id) NOT VALID");
      jdbc.execute("CREATE TABLE rehearsal_baseline AS SELECT * FROM canonical_sale_item");
      }
      var baselineIds=new HashSet<>(jdbc.queryForList("select source_record_ref from rehearsal_baseline",String.class));
      check(allIds.containsAll(baselineIds), "Baseline has unexpected identity");
      var expected=new TreeSet<>(allIds);expected.removeAll(baselineIds);
      var reviewed=new TreeSet<String>();
      try(var lines=Files.lines(Path.of("/tmp/goldys-history-comparison-20261126/missing-candidates.csv"))) {
        lines.skip(1).forEach(line -> reviewed.add(line.split(",",2)[0]));
      }
      check(expected.equals(reviewed) && expected.size()==369517,"Missing set differs from reviewed manifest");
      var ingest=ctx.getBean(IngestionService.class);
      var canonical=ctx.getBean(com.goldys.platform.canonical.CanonicalSaleItemIngest.class);
      var ledger=ctx.getBean(RawLedgerQuery.class);
      var tx=new TransactionTemplate(ctx.getBean(PlatformTransactionManager.class));
      var em=ctx.getBean(EntityManager.class);
      var result=new LinkedHashMap<String,Object>();
      var rawIds=new LinkedHashMap<String,UUID>();
      long started=System.nanoTime();int total=jdbc.queryForObject("select count(*) from canonical_sale_item",Integer.class)-41743;
      int previouslyInserted=total;
      check(total>=0 && total<=369517,"Unexpected resumed count");
      for(var entry:rowsByFile.entrySet()) {
        byte[] bytes=Files.readAllBytes(SOURCE.resolve(entry.getKey()));
        check(sha256(bytes).equals(hashes.get(entry.getKey())),"Source changed before import");
        UUID raw=ingest.ingestPush("LIGHTSPEED","lightspeed-sale-items",FetchMethod.MANUAL,"text/csv",bytes,"UTF-8","lightspeed-sale-items");
        rawIds.put(entry.getKey(),raw);
        check(Arrays.equals(bytes,ledger.payloadBytes(raw)), "Raw bytes differ");
        ingest.recordStage(raw,IngestionStageKind.PARSED,IngestionStageOutcome.SUCCESS);
        ingest.recordQualification(raw,"HISTORY_REHEARSAL_ONLY","Local rehearsal: observed closed dates; site/company association and trading boundary unverified; receipt/product metadata unobserved. Existing conflicts held.");
        var present=new HashSet<>(jdbc.queryForList("select source_record_ref from canonical_sale_item where superseded_at is null",String.class));
        var rows=entry.getValue().stream().filter(r -> !present.contains(r.receiptLineId())).toList();
        int inserted=process(rows,raw,tx,em,canonical);
        ingest.recordStage(raw,IngestionStageKind.CANONICALIZED,IngestionStageOutcome.SUCCESS);
        total+=inserted;
        System.out.println("REHEARSAL "+entry.getKey()+" inserted="+inserted+" cumulative="+total);
      }
      check(total==369517,"Unexpected insert count");
      check(jdbc.queryForObject("select count(*) from canonical_sale_item",Long.class)==411260,"Unexpected canonical versions");
      check(jdbc.queryForObject("select count(*) from rehearsal_baseline b join canonical_sale_item c using(id) where to_jsonb(b)<>to_jsonb(c)",Long.class)==0,"Existing metadata or facts changed");
      long duplicate=jdbc.queryForObject("select count(*) from (select source_record_ref from canonical_sale_item where superseded_at is null group by 1 having count(*)<>1) x",Long.class);
      check(duplicate==0,"Duplicate current identities");
      // A full retry exercises the same service, including already-present source keys.
      int retry=0;
      for(var entry:rowsByFile.entrySet()) {
        UUID raw=rawIds.get(entry.getKey());var rows=entry.getValue();
        retry+=process(rows,raw,tx,em,canonical);
        System.out.println("RETRY "+entry.getKey()+" inserted="+retry);
      }
      check(retry==0,"Retry inserted extra rows");
      var projector=ctx.getBean(SaleItemProjector.class);
      for(var day:dates)projector.recompute(day);
      result.put("inserted",total);result.put("retry_inserted",retry);result.put("existing_rows_unchanged",41743);result.put("resumed_previously_inserted",previouslyInserted);
      result.put("source_sha256",hashes);result.put("baseline_sha256",sha256(Files.readAllBytes(WORK.resolve("baseline.ndjson"))));
      result.put("raw_ids_local_only",rawIds);result.put("observed_dates",dates.size());
      result.put("seconds",(System.nanoTime()-started)/1_000_000_000L);
      result.put("annual",jdbc.queryForList("select sum(quantity_sold) quantity,sum(amount) amount,sum(total_tax) tax from canonical_sale_item where trading_date between '2025-01-01' and '2025-12-31' and superseded_at is null"));
      result.put("projected",jdbc.queryForList("select sum(quantity) quantity,sum(amount) amount from resolved_sale_item_day where trading_date between '2025-01-01' and '2025-12-31'"));
      result.put("parma",jdbc.queryForList("select item_name,sum(quantity_sold) quantity,count(distinct trading_date) observed_days from canonical_sale_item where trading_date between '2025-01-01' and '2025-12-31' and superseded_at is null and lower(item_name) like '%parma%' group by item_name order by item_name"));
      for(var entry:hashes.entrySet())check(sha256(Files.readAllBytes(SOURCE.resolve(entry.getKey()))).equals(entry.getValue()),"Original changed");
      Files.writeString(WORK.resolve("result.json"),JSON.writerWithDefaultPrettyPrinter().writeValueAsString(result));
      System.out.println("REHEARSAL COMPLETE; production unchanged; 14 corrections still held");
    }
  }
}
