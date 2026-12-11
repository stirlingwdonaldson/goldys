package com.goldys.platform.reconciliation;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.IngestionDayActivity;
import com.goldys.platform.semantic.DataCompleteness;
import com.goldys.platform.semantic.DataCompletenessQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DataCompletenessQueryImpl implements DataCompletenessQuery {
  private final JdbcTemplate jdbc;
  private final IngestionDayActivity ingestion;
  private final VenueClock clock;

  public DataCompletenessQueryImpl(
      JdbcTemplate jdbc, IngestionDayActivity ingestion, VenueClock clock) {
    this.jdbc = jdbc;
    this.ingestion = ingestion;
    this.clock = clock;
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 30)
  public DataCompleteness completeness(LocalDate from, LocalDate to) {
    var zone = clock.zone();
    return DataCompletenessAssembly.assemble(
        from,
        to,
        clock.clock().instant(),
        zone,
        published(from, to),
        coverageStarts(),
        salesTotals(from, to),
        ingestion.activity(from, to, zone),
        ingestion.flags(from, to, zone),
        ingestion.connectorRuns());
  }

  private List<DataCompletenessAssembly.Published> published(LocalDate from, LocalDate to) {
    String zone = clock.zone().getId();
    return jdbc.query(
        """
        select 'LIGHTSPEED','daily-sales',trading_date,count(*) from canonical_daily_sales
          where source_system in ('LIGHTSPEED','LIGHTSPEED_PAYMENTS') and superseded_at is null
            and valid_to is null and trading_date between ? and ? group by 3
        union all select 'LIGHTSPEED','payments',trading_date,count(*) from canonical_payment
          where source_system='LIGHTSPEED' and superseded_at is null and valid_to is null
            and trading_date between ? and ? group by 3
        union all select 'LIGHTSPEED','sale-items',trading_date,count(*) from canonical_sale_item
          where source_system='LIGHTSPEED' and superseded_at is null and valid_to is null
            and trading_date between ? and ? group by 3
        union all select 'CTB','daily-sales',trading_date,count(*) from canonical_daily_sales
          where source_system='CTB' and superseded_at is null and valid_to is null
            and trading_date between ? and ? group by 3
        union all select 'CTB','product-sales',trading_date,count(*) from canonical_product_sales
          where source_system='CTB' and superseded_at is null and valid_to is null
            and trading_date between ? and ? group by 3
        union all select 'CTB','invoices',invoice_date,count(*) from canonical_invoice
          where source_system='CTB' and superseded_at is null and valid_to is null
            and invoice_date between ? and ? group by 3
        union all select 'TANDA','labour',labour_date,count(*) from canonical_labour_entry
          where source_system='TANDA' and superseded_at is null and valid_to is null
            and labour_date between ? and ? group by 3
        union all select 'OPENTABLE','reservations',(reservation_at at time zone ?)::date,count(*)
          from canonical_reservation
          where source_system='OPENTABLE' and superseded_at is null and valid_to is null
            and reservation_at >= ?::date::timestamp at time zone ?
            and reservation_at < (?::date + 1)::timestamp at time zone ? group by 3
        """,
        (rs, i) ->
            new DataCompletenessAssembly.Published(
                rs.getString(1), rs.getString(2), rs.getObject(3, LocalDate.class), rs.getLong(4)),
        from,
        to,
        from,
        to,
        from,
        to,
        from,
        to,
        from,
        to,
        from,
        to,
        from,
        to,
        zone,
        from,
        zone,
        to,
        zone);
  }

  private List<DataCompletenessAssembly.Published> coverageStarts() {
    return jdbc.query(
        """
        select 'LIGHTSPEED','daily-sales',min(trading_date) from canonical_daily_sales
          where source_system in ('LIGHTSPEED','LIGHTSPEED_PAYMENTS') and superseded_at is null
            and valid_to is null
        union all select 'LIGHTSPEED','payments',min(trading_date) from canonical_payment
          where source_system='LIGHTSPEED' and superseded_at is null and valid_to is null
        union all select 'LIGHTSPEED','sale-items',min(trading_date) from canonical_sale_item
          where source_system='LIGHTSPEED' and superseded_at is null and valid_to is null
        union all select 'CTB','daily-sales',min(trading_date) from canonical_daily_sales
          where source_system='CTB' and superseded_at is null and valid_to is null
        union all select 'TANDA','labour',min(labour_date) from canonical_labour_entry
          where source_system='TANDA' and superseded_at is null and valid_to is null
        """,
        (rs, i) ->
            new DataCompletenessAssembly.Published(
                rs.getString(1), rs.getString(2), rs.getObject(3, LocalDate.class), 0));
  }

  private List<DataCompletenessAssembly.SalesTotal> salesTotals(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
        select trading_date,source_system,sum(total_sales) from canonical_daily_sales
        where source_system in ('LIGHTSPEED','LIGHTSPEED_PAYMENTS','CTB')
          and superseded_at is null and valid_to is null and trading_date between ? and ?
        group by 1,2
        """,
        (rs, i) ->
            new DataCompletenessAssembly.SalesTotal(
                rs.getObject(1, LocalDate.class), rs.getString(2), rs.getBigDecimal(3)),
        from,
        to);
  }
}
