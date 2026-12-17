# Ask Goldy's in the owner view: streaming and page context

**Status:** Proposed 2026-12-17, for owner review. Records the choices made while building
Ask Goldy's in `web/` under [the skeleton decision](2026-12-16-owner-view-skeleton.md).

## Streaming

- Answers stream, so Ask cannot use the form-post-and-303 mutation seam. The browser posts
  JSON to the route handler `web/app/(app)/ask/chat/route.ts`, which checks `isSameOrigin`
  like every other handler, calls `getApi().askGoldys()` and relays the events as
  newline-delimited JSON.
- The live adapter reads Java's server-sent events from `/api/conversational/chat` and
  validates each one before it reaches the page. A failure before the stream starts (signed
  out, no access, Ask not configured on the server) becomes an HTTP error, which the panel
  shows as its own state, never as an empty answer.
- **Lint exemption.** `fetch` is otherwise allowed only in `web/lib/api/live.ts`. The
  browser has to make one request of its own to read the stream, so
  `web/components/ask/ask-client.ts` is exempt too. It talks only to the same-origin route
  handler; Java is still reached only through `getApi()`.

## Conversation state

- The open conversation lives in memory in the shell's Ask provider, so it carries over
  between pages and from the panel to the full page. A reload starts a new one.
- Saved conversations are opened on the full page with `?thread=`, which loads them on the
  server and resumes them, so a follow-up continues the saved thread.

## Page context

- Each question carries the page, period and Food/Bev/Both selection it was asked from, as
  one `AskContext`. The route handler drops it in one function, `backendAskInput`, because
  Java's chat request does not accept context yet. When it does, that function is the only
  change on this side.
- Context is shown only where it adds information: on the full page, which page the
  question is about (the page itself is no longer in view), and on an earlier answer, the
  parts of its context that differ from what is on screen now.

## Not ported from `frontend/`

- Saving a dashboard draft from an answer: an answer that includes one says that saving
  views is under development, until Data › Saved views exists.
- Renaming and deleting saved conversations.
- Full Markdown in answers: paragraphs, bulleted lists and bold are rendered; other
  Markdown shows as plain text.
