package com.goldys.platform.api;

import com.goldys.platform.application.VenueSettingsService;
import com.goldys.platform.application.VenueSettingsService.Settings;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/venue-settings")
public class VenueSettingsController {
  private final VenueSettingsService settings;
  private final CurrentUserService currentUser;

  public VenueSettingsController(VenueSettingsService settings, CurrentUserService currentUser) {
    this.settings = settings;
    this.currentUser = currentUser;
  }

  @GetMapping
  Settings get(@AuthenticationPrincipal AccountUserDetails user) {
    return settings.get(currentUser.roleOf(user));
  }

  @PutMapping
  Settings save(@RequestBody Settings body, @AuthenticationPrincipal AccountUserDetails user) {
    return settings.save(currentUser.roleOf(user), user.id(), body);
  }
}
