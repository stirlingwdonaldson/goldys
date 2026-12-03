package com.goldys.platform.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.api.ApiErrorResponse;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.StaffProfileSummary;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.session.SessionRegistryImpl;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.session.HttpSessionEventPublisher;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

@Configuration
public class SecurityConfig {
  private final ObjectMapper objectMapper = new ObjectMapper();

  private static final RequestMatcher INGEST_WEBHOOKS =
      AntPathRequestMatcher.antMatcher("/api/ingest/**");

  private static final RequestMatcher WORKSPACE_WORKER =
      AntPathRequestMatcher.antMatcher("/api/workspace-worker/**");

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityContextRepository securityContextRepository() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  SessionRegistry sessionRegistry() {
    return new SessionRegistryImpl();
  }

  @Bean
  HttpSessionEventPublisher httpSessionEventPublisher() {
    return new HttpSessionEventPublisher();
  }

  @Bean
  SecurityFilterChain securityFilterChain(
      HttpSecurity http,
      SecurityContextRepository securityContexts,
      SessionRegistry sessionRegistry)
      throws Exception {
    http.authorizeHttpRequests(
        auth ->
            auth.requestMatchers(
                    AntPathRequestMatcher.antMatcher("/api/health"),
                    INGEST_WEBHOOKS,
                    WORKSPACE_WORKER,
                    AntPathRequestMatcher.antMatcher("/api/auth/login"),
                    AntPathRequestMatcher.antMatcher("/actuator/health"),
                    AntPathRequestMatcher.antMatcher("/actuator/prometheus"),
                    AntPathRequestMatcher.antMatcher("/error"))
                .permitAll()
                .anyRequest()
                .authenticated());

    http.csrf(
        csrf ->
            csrf.ignoringRequestMatchers(
                    INGEST_WEBHOOKS,
                    WORKSPACE_WORKER,
                    AntPathRequestMatcher.antMatcher("/api/auth/login"))
                .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()));

    http.securityContext(context -> context.securityContextRepository(securityContexts));

    http.sessionManagement(
        session ->
            session
                .maximumSessions(-1)
                .sessionRegistry(sessionRegistry)
                .expiredSessionStrategy(
                    event -> {
                      HttpServletResponse response = event.getResponse();
                      response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                      response.setContentType("application/json");
                      objectMapper.writeValue(
                          response.getWriter(),
                          new ApiErrorResponse(
                              "AUTH_REQUIRED",
                              "Your session has ended. Sign in again.",
                              (String)
                                  event.getRequest().getAttribute(CorrelationIdFilter.ATTRIBUTE),
                              Map.of()));
                    }));

    http.addFilterAfter(new MustChangePasswordFilter(), AuthorizationFilter.class);

    http.exceptionHandling(
        exceptions ->
            exceptions.defaultAuthenticationEntryPointFor(
                (request, response, exception) -> {
                  response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                  response.setContentType("application/json");
                  objectMapper.writeValue(
                      response.getWriter(),
                      new ApiErrorResponse(
                          "AUTH_REQUIRED",
                          "Sign in to continue.",
                          (String) request.getAttribute(CorrelationIdFilter.ATTRIBUTE),
                          Map.of()));
                },
                AntPathRequestMatcher.antMatcher("/api/**")));

    http.formLogin(
        form ->
            form.loginProcessingUrl("/api/auth/login")
                .usernameParameter("email")
                .successHandler(this::successHandler)
                .failureHandler(this::failureHandler));

    http.logout(
        logout ->
            logout
                .logoutUrl("/api/auth/logout")
                .logoutSuccessHandler(
                    (request, response, authentication) -> response.setStatus(204)));

    http.headers(
        headers ->
            headers
                .frameOptions(frameOptions -> frameOptions.sameOrigin())
                .addHeaderWriter(new StreamingCacheControlHeaderWriter()));

    return http.build();
  }

  private void successHandler(
      HttpServletRequest request, HttpServletResponse response, Authentication authentication)
      throws IOException {
    AccountUserDetails user = (AccountUserDetails) authentication.getPrincipal();
    response.setStatus(200);
    response.setContentType("application/json");
    objectMapper.writeValue(
        response.getWriter(),
        new StaffProfileSummary(
            user.displayName(), user.department(), user.seniority(), user.mustChangePassword()));
  }

  private void failureHandler(
      HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
      throws IOException {
    response.setStatus(401);
    response.setContentType("application/json");
    objectMapper.writeValue(
        response.getWriter(),
        new ApiErrorResponse("INVALID_CREDENTIALS", "Invalid email or password", null, Map.of()));
  }
}
