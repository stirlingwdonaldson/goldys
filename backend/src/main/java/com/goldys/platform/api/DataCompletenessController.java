package com.goldys.platform.api;

import com.goldys.platform.application.DataCompletenessService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.semantic.DataCompleteness;
import java.time.LocalDate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/data-completeness")
public class DataCompletenessController {
  private final DataCompletenessService completeness;
  private final CurrentUserService users;

  public DataCompletenessController(
      DataCompletenessService completeness, CurrentUserService users) {
    this.completeness = completeness;
    this.users = users;
  }

  @GetMapping
  DataCompleteness completeness(
      @AuthenticationPrincipal AccountUserDetails user,
      @RequestParam(required = false) LocalDate from,
      @RequestParam(required = false) LocalDate to) {
    return completeness.completeness(users.roleOf(user), from, to);
  }
}
