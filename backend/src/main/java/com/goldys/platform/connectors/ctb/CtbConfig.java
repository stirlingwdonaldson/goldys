package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.CanonicalWastageIngest;
import com.goldys.platform.canonical.ProductMappingIngest;
import com.goldys.platform.canonical.SaleRecipeLinkIngest;
import com.goldys.platform.canonical.SourceProductSaleFactIngest;
import com.goldys.platform.config.VenueClock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CtbConfig {
  @Bean
  CtbConnector ctbConnector(
      @Value("${ctb.base-url:https://web.cookingthebooks.com.au}") String baseUrl,
      @Value("${ctb.email:}") String email,
      @Value("${ctb.password:}") String password,
      CtbRevenueParser parser,
      CanonicalDailySalesIngest canonical,
      CtbSaleItemParser saleItemParser,
      CanonicalProductSalesIngest productSales,
      CtbSaleRecipeLinkParser saleRecipeLinkParser,
      SaleRecipeLinkIngest saleRecipeLinkIngest,
      ProductMappingIngest productMapping,
      SourceProductSaleFactIngest sourceSaleFact,
      CtbWastageParser wastageParser,
      CanonicalWastageIngest wastageIngest,
      VenueClock venueClock,
      CtbStocktakeRefresh stocktakes,
      CtbStockOrderRefresh stockOrders) {
    return new CtbConnector(
        new CtbClient(baseUrl),
        email,
        password,
        parser,
        canonical,
        saleItemParser,
        productSales,
        saleRecipeLinkParser,
        saleRecipeLinkIngest,
        productMapping,
        sourceSaleFact,
        wastageParser,
        wastageIngest,
        venueClock,
        stocktakes,
        stockOrders);
  }

  @Bean(defaultCandidate = false)
  CtbStocktakeConnector ctbStocktakeConnector(
      @Value("${ctb.base-url:https://web.cookingthebooks.com.au}") String baseUrl,
      @Value("${ctb.email:}") String email,
      @Value("${ctb.password:}") String password,
      CtbStocktakeRefresh stocktakes,
      VenueClock venueClock) {
    return new CtbStocktakeConnector(
        new CtbClient(baseUrl), email, password, stocktakes, venueClock);
  }
}
