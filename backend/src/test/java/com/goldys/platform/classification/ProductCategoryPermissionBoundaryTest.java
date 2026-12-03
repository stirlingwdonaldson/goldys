package com.goldys.platform.classification;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresContainerConfiguration.class)
class ProductCategoryPermissionBoundaryTest {

  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate jdbc;
  @Autowired TestAccounts testAccounts;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table user_account cascade");
  }

  @Test
  void ownerReadsTaxonomy() throws Exception {
    testAccounts.createOwner("owner@example.com", "Owner", "password123");
    Login owner = login("owner@example.com", "password123");

    mvc.perform(get("/api/products/categories/taxonomy").session(owner.session()))
        .andExpect(status().isOk());
  }

  @Test
  void ownerReadsAndAddsSuggestions() throws Exception {
    testAccounts.createOwner("owner@example.com", "Owner", "password123");
    Login owner = login("owner@example.com", "password123");

    mvc.perform(get("/api/products/categories/suggestions").session(owner.session()))
        .andExpect(status().isOk());

    mvc.perform(
            post("/api/products/categories/suggestions")
                .session(owner.session())
                .cookie(owner.xsrf())
                .header("X-XSRF-TOKEN", owner.xsrf().getValue())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Beer\",\"groupName\":\"Drinks\"}"))
        .andExpect(status().isOk());
  }

  @Test
  void userWithoutProductCategoryGrantIsDenied() throws Exception {
    testAccounts.createStaff("staff@example.com", "Staff", "password123");
    Login staff = login("staff@example.com", "password123");

    mvc.perform(get("/api/products/categories/taxonomy").session(staff.session()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("NOT_PERMITTED"));
  }

  @Test
  void userWithoutProductCategoryGrantIsDeniedSuggestions() throws Exception {
    testAccounts.createStaff("staff@example.com", "Staff", "password123");
    Login staff = login("staff@example.com", "password123");

    mvc.perform(get("/api/products/categories/suggestions").session(staff.session()))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("NOT_PERMITTED"));
  }

  private Login login(String email, String password) throws Exception {
    MockHttpSession session = new MockHttpSession();
    MvcResult result =
        mvc.perform(
                post("/api/auth/login")
                    .session(session)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", email)
                    .param("password", password))
            .andExpect(status().isOk())
            .andReturn();
    Cookie xsrf = result.getResponse().getCookie("XSRF-TOKEN");
    return new Login(session, xsrf);
  }

  private record Login(MockHttpSession session, Cookie xsrf) {}
}
