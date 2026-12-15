package com.goldys.platform.api;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.connectors.ctb.InvoiceExceptionReviewService;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/invoice-checks")
public class InvoiceExceptionReviewController {
  private final InvoiceExceptionReviewService reviews;
  private final CurrentUserService current;

  public InvoiceExceptionReviewController(
      InvoiceExceptionReviewService reviews, CurrentUserService current) {
    this.reviews = reviews;
    this.current = current;
  }

  @GetMapping("/{id}")
  InvoiceExceptionReviewService.Detail detail(
      @PathVariable UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return reviews.detail(current.roleOf(user), id);
  }

  @PostMapping("/{id}/accept")
  void accept(
      @PathVariable UUID id,
      @RequestBody Decision request,
      @AuthenticationPrincipal AccountUserDetails user) {
    reviews.accept(current.roleOf(user), user.id(), id, request.reason());
  }

  @PostMapping("/{id}/retry")
  InvoiceExceptionReviewService.RetryResult retry(
      @PathVariable UUID id,
      @RequestBody Retry request,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reviews.retry(
        current.roleOf(user), user.id(), id, request.documentId(), request.reason());
  }

  public record Decision(String reason) {}

  public record Retry(UUID documentId, String reason) {}
}
