package com.goldys.platform.conversational;

public sealed interface ConversationEvent
    permits ConversationEvent.TextDelta, ConversationEvent.Answer, ConversationEvent.Error {

  record TextDelta(String delta) implements ConversationEvent {}

  record Answer(AnswerPayload payload) implements ConversationEvent {}

  record Error(String message) implements ConversationEvent {}
}
