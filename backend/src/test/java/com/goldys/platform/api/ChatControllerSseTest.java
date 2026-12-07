package com.goldys.platform.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.config.SecurityConfig;
import com.goldys.platform.conversational.AssistantService;
import com.goldys.platform.conversational.ChatController;
import com.goldys.platform.conversational.ConversationService;
import jakarta.servlet.AsyncEvent;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockAsyncContext;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import reactor.core.publisher.Flux;

@WebMvcTest(ChatController.class)
@Import(SecurityConfig.class)
class ChatControllerSseTest {

  @Autowired MockMvc mvc;

  @MockitoBean CurrentUserService currentUser;
  @MockitoBean PermissionService permissions;
  @MockitoBean ConversationService conversations;
  @MockitoBean AssistantService assistant;

  @Test
  void streamsAnSseAnswerForAnAcceptEventStreamRequest() throws Exception {
    when(currentUser.roleOf(any())).thenReturn(ownerRole());
    when(conversations.contextFor(any(), any(), any()))
        .thenReturn(new ConversationService.PreparedTurn(UUID.randomUUID(), List.of()));
    when(assistant.stream(any(), any())).thenReturn(Flux.empty());

    mvc.perform(
            post("/api/conversational/chat")
                .with(authenticated(owner()))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.TEXT_EVENT_STREAM)
                .content("{\"message\":\"hi\"}"))
        .andExpect(status().isOk());
  }

  @Test
  void revocationStopsLaterTextBeforeItLeavesTheServer() throws Exception {
    when(currentUser.roleOf(any())).thenReturn(ownerRole());
    when(conversations.contextFor(any(), any(), any()))
        .thenReturn(new ConversationService.PreparedTurn(UUID.randomUUID(), List.of()));
    when(assistant.stream(any(), any()))
        .thenReturn(
            Flux.just(
                new com.goldys.platform.conversational.ConversationEvent.TextDelta(
                    "Already authorized"),
                new com.goldys.platform.conversational.ConversationEvent.TextDelta(
                    "Restricted late text")));
    org.mockito.Mockito.doNothing()
        .doThrow(new com.goldys.platform.auth.AccessDeniedException("Revoked"))
        .when(conversations)
        .authorizeOutput(any(), any());
    var request =
        mvc.perform(
                post("/api/conversational/chat")
                    .with(authenticated(owner()))
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.TEXT_EVENT_STREAM)
                    .content("{\"message\":\"hi\"}"))
            .andReturn();
    var response =
        mvc.perform(
                org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch(
                    request))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    org.assertj.core.api.Assertions.assertThat(response)
        .contains("Already authorized", "access changed")
        .doesNotContain("Restricted late text");
  }

  @ParameterizedTest
  @ValueSource(strings = {"complete", "error", "timeout"})
  void servletTerminationCancelsUpstreamGeneration(String termination) throws Exception {
    when(currentUser.roleOf(any())).thenReturn(ownerRole());
    when(conversations.contextFor(any(), any(), any()))
        .thenReturn(new ConversationService.PreparedTurn(UUID.randomUUID(), List.of()));
    AtomicBoolean cancelled = new AtomicBoolean();
    when(assistant.stream(any(), any()))
        .thenReturn(
            Flux.<com.goldys.platform.conversational.ConversationEvent>never()
                .doOnCancel(() -> cancelled.set(true)));
    var result =
        mvc.perform(
                post("/api/conversational/chat")
                    .with(authenticated(owner()))
                    .with(csrf())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.TEXT_EVENT_STREAM)
                    .content("{\"message\":\"hi\"}"))
            .andReturn();
    var context = (MockAsyncContext) result.getRequest().getAsyncContext();
    org.assertj.core.api.Assertions.assertThat(cancelled).isFalse();
    var event = new AsyncEvent(context, new java.io.IOException("Client disconnected"));
    for (var listener : context.getListeners()) {
      switch (termination) {
        case "complete" -> listener.onComplete(event);
        case "error" -> listener.onError(event);
        case "timeout" -> listener.onTimeout(event);
        default -> throw new AssertionError(termination);
      }
    }
    org.assertj.core.api.Assertions.assertThat(cancelled).isTrue();
    org.mockito.Mockito.verify(conversations, org.mockito.Mockito.never())
        .complete(any(), any(), any(), any(), any(), any());
  }

  private static AccountUserDetails owner() {
    return new AccountUserDetails(
        UUID.randomUUID(), "owner@example.com", "hash", "Owner", "ALL", "OWNER", true);
  }

  private static UserRole ownerRole() {
    return new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  }

  private static RequestPostProcessor authenticated(AccountUserDetails user) {
    return authentication(
        new UsernamePasswordAuthenticationToken(user, user.passwordHash(), List.of()));
  }
}
