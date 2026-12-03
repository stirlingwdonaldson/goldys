package com.goldys.platform.query;

import javax.sql.DataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class QueryJdbcConfig {

  @Bean("queryJdbcTemplate")
  JdbcTemplate queryJdbcTemplate(DataSource dataSource) {
    JdbcTemplate template = new JdbcTemplate(dataSource);
    template.setQueryTimeout(8);
    return template;
  }
}
