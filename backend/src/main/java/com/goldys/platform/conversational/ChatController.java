package com.goldys.platform.conversational;

import com.goldys.platform.api.NotConfiguredException;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.ai.chat.messages.Message;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import reactor.core.Disposable;
import reactor.core.Disposables;
import reactor.core.publisher.BaseSubscriber;

@RestController
@RequestMapping("/api/conversational")
public class ChatController {
  private static final ResourceKey RESOURCE = new ResourceKey("conversational.chat");

  private final CurrentUserService currentUser;
  private final PermissionService permissions;
  private final ConversationService conversations;
  private final ObjectProvider<AssistantService> assistant;

  public ChatController(
      CurrentUserService currentUser,
      PermissionService permissions,
      ConversationService conversations,
      ObjectProvider<AssistantService> assistant) {
    this.currentUser = currentUser;
    this.permissions = permissions;
    this.conversations = conversations;
    this.assistant = assistant;
  }

  @PostMapping(path = "/chat", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  SseEmitter chat(
      @Valid @RequestBody ChatRequest request, @AuthenticationPrincipal AccountUserDetails user) {
    UserRole role = currentUser.roleOf(user);
    permissions.require(role, RESOURCE, PermissionAction.READ);

    AssistantService service = assistant.getIfAvailable();
    if (service == null) {
      throw new NotConfiguredException(
          "Ask Goldy's is not configured (set OPENAI_API_KEY and SPRING_AI_MODEL_CHAT=openai).");
    }

    ConversationService.PreparedTurn turn =
        conversations.contextFor(user.id(), request.threadId(), request.message());
    List<Message> context = turn.messages();

    Disposable.Swap subscription = Disposables.swap();
    SseEmitter emitter =
        new SseEmitter(0L) {
          @Override
          public void complete() {
            subscription.dispose();
            super.complete();
          }

          @Override
          public void completeWithError(Throwable error) {
            subscription.dispose();
            super.completeWithError(error);
          }
        };
    emitter.onCompletion(subscription::dispose);
    emitter.onTimeout(subscription::dispose);
    emitter.onError(error -> subscription.dispose());
    StringBuilder assistantText = new StringBuilder();
    BaseSubscriber<ConversationEvent> subscriber =
        new BaseSubscriber<>() {
          @Override
          protected void hookOnNext(ConversationEvent event) {
            conversations.authorizeOutput(user.id(), turn.threadId());
            handle(emitter, event, assistantText, user.id(), turn.threadId());
          }

          @Override
          protected void hookOnError(Throwable error) {
            send(
                emitter,
                new ConversationEvent.Error(
                    "The investigation stopped or access changed. Start a new conversation."));
            emitter.complete();
          }

          @Override
          protected void hookOnComplete() {
            emitter.complete();
          }
        };
    subscription.update(subscriber);
    service.stream(context, role).subscribe(subscriber);
    return emitter;
  }

  private void handle(
      SseEmitter emitter,
      ConversationEvent event,
      StringBuilder assistantText,
      UUID userId,
      UUID threadId) {
    switch (event) {
      case ConversationEvent.TextDelta(var delta) -> {
        assistantText.append(delta);
        send(emitter, event);
      }
      case ConversationEvent.Answer(var payload) -> {
        String text = assistantText.toString();
        if (!text.isBlank()) {
          try {
            conversations.complete(
                userId, threadId, text, payload.trace(), payload.provider(), payload.model());
          } catch (RuntimeException e) {
            send(emitter, new ConversationEvent.Error("Something went wrong saving the answer."));
            return;
          }
        }
        send(emitter, event);
      }
      case ConversationEvent.Error(var message) -> send(emitter, event);
    }
  }

  private static void send(SseEmitter emitter, ConversationEvent event) {
    try {
      switch (event) {
        case ConversationEvent.TextDelta(var delta) ->
            emitter.send(SseEmitter.event().name("text").data(Map.of("delta", delta)));
        case ConversationEvent.Answer(var payload) ->
            emitter.send(SseEmitter.event().name("answer").data(payload));
        case ConversationEvent.Error(var message) ->
            emitter.send(SseEmitter.event().name("error").data(Map.of("message", message)));
      }
    } catch (IOException e) {
      emitter.completeWithError(e);
    }
  }
}
