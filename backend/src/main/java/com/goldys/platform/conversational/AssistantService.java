package com.goldys.platform.conversational;

import com.goldys.platform.auth.UserRole;
import java.util.List;
import org.springframework.ai.chat.messages.Message;
import reactor.core.publisher.Flux;

public interface AssistantService {
  Flux<ConversationEvent> stream(List<Message> context, UserRole role);
}
