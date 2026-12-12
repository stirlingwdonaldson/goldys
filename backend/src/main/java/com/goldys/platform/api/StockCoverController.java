package com.goldys.platform.api;

import com.goldys.platform.application.StockCoverForecast;
import com.goldys.platform.application.StockCoverService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stock-cover")
public class StockCoverController {
  private final StockCoverService stockCover;
  private final CurrentUserService currentUser;

  public StockCoverController(StockCoverService stockCover, CurrentUserService currentUser) {
    this.stockCover = stockCover;
    this.currentUser = currentUser;
  }

  /** Top-item usage forecast against expected stock on hand, at most 14 days ahead. */
  @GetMapping("/top-items")
  StockCoverForecast topItems(
      @RequestParam(required = false) Integer horizonDays,
      @AuthenticationPrincipal AccountUserDetails user) {
    return stockCover.topItems(currentUser.roleOf(user), horizonDays);
  }
}
