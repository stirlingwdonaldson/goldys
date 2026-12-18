package com.goldys.platform.api;

import com.goldys.platform.application.PlatformFigureService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.semantic.PlatformFigureComparison;
import com.goldys.platform.semantic.PlatformFigureQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/platform-figures")
public class PlatformFigureController {
  private final PlatformFigureService figures;
  private final CurrentUserService users;

  public PlatformFigureController(PlatformFigureService figures, CurrentUserService users) {
    this.figures = figures;
    this.users = users;
  }

  @GetMapping("/comparison")
  List<PlatformFigureComparison> comparison(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to) {
    return figures.compare(users.roleOf(user), from, to);
  }

  @GetMapping("/invoice-line-mismatches")
  List<PlatformFigureQuery.InvoiceLineMismatch> invoiceLineMismatches(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to) {
    return figures.invoiceLineMismatches(users.roleOf(user), from, to);
  }
}
