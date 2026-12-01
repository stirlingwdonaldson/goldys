package com.goldys.platform.conversational;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.*;
import com.goldys.platform.reporting.ToolDispatcher;
import java.time.Clock;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.metadata.ChatResponseMetadata;
import org.springframework.ai.chat.model.*;
import org.springframework.ai.chat.prompt.Prompt;
import reactor.core.publisher.Flux;

class AnswerProviderTest {
  @Test
  void recordsResponseModelRatherThanCurrentConfiguration() {
    ChatModel model = mock(ChatModel.class);
    when(model.stream(any(Prompt.class)))
        .thenReturn(
            Flux.just(
                new ChatResponse(
                    List.of(new Generation(new AssistantMessage("Recorded answer"))),
                    ChatResponseMetadata.builder().model("actual-response-model").build())));
    var service =
        new ChatClientAssistantService(
            ChatClient.builder(model).build(),
            List.of(),
            mock(ToolDispatcher.class),
            new ReportingToolCallbacks(),
            new ObjectMapper(),
            Clock.systemUTC(),
            "openai");
    var events =
        service.stream(
                List.of(new UserMessage("Hello")),
                new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER")))
            .collectList()
            .block();
    var payload = ((ConversationEvent.Answer) events.getLast()).payload();
    assertThat(payload.provider()).isEqualTo("openai");
    assertThat(payload.model()).isEqualTo("actual-response-model");
    assertThat(new ConversationContext().toAnswerPayload().provider()).isNull();
  }
}
