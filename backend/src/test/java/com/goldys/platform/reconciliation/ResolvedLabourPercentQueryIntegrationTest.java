package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class ResolvedLabourPercentQueryIntegrationTest {
  private static final LocalDate MON = LocalDate.of(2026, 12, 14);

  @Autowired JdbcTemplate jdbc;
  @Autowired ResolvedLabourPercentQuery query;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table resolved_labour_day");
    jdbc.update("delete from resolved_daily_sales");
  }

  private void labour(LocalDate date, String team, String cost) {
    jdbc.update(
        "insert into resolved_labour_day(trading_date,department,actual_cost,resolution_type,authoritative_source,has_conflict,resolved_at) values (?,?,?::numeric,'single','TANDA',false,now())",
        date,
        team,
        cost);
  }

  private void sales(LocalDate date, String net) {
    jdbc.update(
        "insert into resolved_daily_sales(trading_date,total_sales,net_sales,gst,resolution_type,authoritative_source,has_conflict,resolved_at) values (?,?::numeric*1.1,?::numeric,?::numeric*0.1,'single','LIGHTSPEED',false,now())",
        date,
        net,
        net,
        net);
  }

  @Test
  void everyDayInTheRangeComesBackWithWagesByDepartmentAndNetSales() {
    labour(MON, "2. Bar", "600");
    labour(MON, "6. Kitchen", "500");
    labour(MON, "Admin", "100");
    labour(MON, "3. Floor", null);
    sales(MON, "4000");
    sales(MON.plusDays(1), "3000");

    var days = query.days(MON, MON.plusDays(2));

    assertThat(days).hasSize(3);
    assertThat(days.get(0).wages()).isEqualByComparingTo("1200");
    assertThat(days.get(0).fohWages()).isEqualByComparingTo("600");
    assertThat(days.get(0).bohWages()).isEqualByComparingTo("500");
    assertThat(days.get(0).netSales()).isEqualByComparingTo("4000");
    assertThat(days.get(1).wages()).isNull();
    assertThat(days.get(1).netSales()).isEqualByComparingTo("3000");
    assertThat(days.get(2).wages()).isNull();
    assertThat(days.get(2).netSales()).isNull();
  }
}
