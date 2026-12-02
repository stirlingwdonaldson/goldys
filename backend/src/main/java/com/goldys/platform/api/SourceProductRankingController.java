package com.goldys.platform.api;

import com.goldys.platform.application.SourceProductRankingService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.semantic.SourceProductRankingQuery;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard/product-rankings")
public class SourceProductRankingController {
  private final SourceProductRankingService service;
  private final CurrentUserService currentUser;

  public SourceProductRankingController(
      SourceProductRankingService service, CurrentUserService currentUser) {
    this.service = service;
    this.currentUser = currentUser;
  }

  @GetMapping
  SourceProductRankingQuery.Result rank(
      @RequestParam SourceProductRankingQuery.Source source,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(required = false) String name,
      @RequestParam(defaultValue = "REVENUE") SourceProductRankingQuery.Order order,
      @RequestParam(defaultValue = "false") boolean export,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int limit,
      @AuthenticationPrincipal AccountUserDetails user) {
    var selection =
        new SourceProductRankingQuery.Selection(source, from, to, name, order, page, limit);
    return export
        ? service.export(currentUser.roleOf(user), selection)
        : service.rank(currentUser.roleOf(user), selection);
  }
}
