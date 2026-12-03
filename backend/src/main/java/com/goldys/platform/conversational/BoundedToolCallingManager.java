package com.goldys.platform.conversational;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.ToolResponseMessage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.model.tool.ToolCallingChatOptions;
import org.springframework.ai.model.tool.ToolCallingManager;
import org.springframework.ai.model.tool.ToolExecutionResult;
import org.springframework.ai.tool.definition.ToolDefinition;

public class BoundedToolCallingManager implements ToolCallingManager {

  public static final int MAX_TOOL_CALLS = 8;

  private static final String LIMIT_MESSAGE =
      "tool-call limit reached: summarize using the data already gathered";

  private final ToolCallingManager delegate;
  private final Runnable onLimit;
  private final AtomicInteger rounds = new AtomicInteger();

  public BoundedToolCallingManager(ToolCallingManager delegate) {
    this(delegate, () -> {});
  }

  public BoundedToolCallingManager(ToolCallingManager delegate, Runnable onLimit) {
    this.delegate = delegate;
    this.onLimit = onLimit;
  }

  @Override
  public List<ToolDefinition> resolveToolDefinitions(ToolCallingChatOptions chatOptions) {
    return delegate.resolveToolDefinitions(chatOptions);
  }

  @Override
  public ToolExecutionResult executeToolCalls(Prompt prompt, ChatResponse chatResponse) {
    if (rounds.incrementAndGet() > MAX_TOOL_CALLS) {
      onLimit.run();
      return refusal();
    }
    return delegate.executeToolCalls(prompt, chatResponse);
  }

  private static ToolExecutionResult refusal() {
    ToolResponseMessage.ToolResponse response =
        new ToolResponseMessage.ToolResponse("bounded-rounds", "bounded-rounds", LIMIT_MESSAGE);
    ToolResponseMessage message =
        ToolResponseMessage.builder().responses(List.of(response)).build();
    return ToolExecutionResult.builder()
        .conversationHistory(List.<Message>of(message))
        .returnDirect(true)
        .build();
  }
}
