package com.goldys.platform.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.semantic.ProjectionPendingException;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

class ProjectionPendingApiTest {
  @RestController
  static class PendingController {
    @GetMapping("/pending-projection-test")
    void read() {
      throw new ProjectionPendingException(ProjectionReadinessQuery.Kind.PAYMENTS);
    }
  }

  @Test
  void pendingProjectionReturnsExplicitRetryableErrorInsteadOfSuccessOrZero() throws Exception {
    MockMvcBuilders.standaloneSetup(new PendingController())
        .setControllerAdvice(new ApiExceptionHandler())
        .build()
        .perform(get("/pending-projection-test"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("RECOMPUTATION_PENDING"));
  }
}
