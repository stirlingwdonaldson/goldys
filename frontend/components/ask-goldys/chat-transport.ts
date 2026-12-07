import { streamChat } from "./stream";

export type ChatTransport = typeof streamChat;

export const streamDemoChat: ChatTransport = async (_threadId, _message, handlers) => {
  handlers.signal?.throwIfAborted();
  await Promise.resolve();
  handlers.signal?.throwIfAborted();
  handlers.onText("This is a synthetic demo answer. Switch off demo mode to ask about your venue's reporting data.");
  await Promise.resolve();
  handlers.signal?.throwIfAborted();
  handlers.onAnswer({
    widgets: [],
    trace: [],
    asOf: new Date().toISOString(),
    notices: ["Demo data only. This question has not been sent to the server or saved as a conversation."],
  });
};

export function chatTransportFor(demo: boolean): ChatTransport {
  return demo ? streamDemoChat : streamChat;
}
