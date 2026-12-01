package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
@Transactional
class VenueSettingsIntegrationTest {
  @Autowired VenueSettingsService settings;
  @Autowired JdbcTemplate jdbc;
  final UserRole owner = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  final UserRole staff = new UserRole(new DepartmentCode("ALL"), new SeniorityCode("STAFF"));

  @Test
  void roundTripsAndRejectsStaleChangesAndDeniedAccess() {
    jdbc.update(
        "INSERT INTO venue_settings (address, hours) VALUES ('Address', '[]'::jsonb) ON CONFLICT (id) DO UPDATE SET revision = 0");
    UUID actor = UUID.randomUUID();
    jdbc.update(
        "INSERT INTO user_account(id,email,password_hash,display_name,department,seniority,active,created_at,updated_at) VALUES (?,?,'hash','Owner','ALL','OWNER',true,now(),now())",
        actor,
        actor + "@example.com");
    var saved = settings.save(owner, actor, VenueSettingsServiceTest.regular());
    assertThat(saved.revision()).isEqualTo(1);
    assertThat(settings.get(owner).hours().getFirst().closesNextDay()).isTrue();
    assertThat(settings.get(owner).address()).contains("Collingwood");
    assertThatThrownBy(() -> settings.save(owner, actor, VenueSettingsServiceTest.regular()))
        .hasMessageContaining("changed since");
    assertThatThrownBy(() -> settings.get(staff)).isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> settings.save(staff, actor, saved))
        .isInstanceOf(AccessDeniedException.class);
  }
}
