# Signed-in browser question runner

This runner exercises the deployed Pi API using the current browser session. It
creates up to 22 separate investigations, sequentially, and incurs the normal
model/search usage for those investigations. It never submits dashboard saves,
source changes, uploads, account changes or deletion requests. Test conversations
remain in history. Results include private business answers: keep the downloaded
JSON private and share it only in the authorized review chat.

Build and test from the repository root:

```sh
bun test ops/ask-goldys/browser-runner.test.js
bun build ops/ask-goldys/browser-entry.js --target=browser --format=iife --outfile=/tmp/goldys-question-runner.js
```

While signed in at `https://platform.swd.sh`, run the built script in that tab's
browser developer console. The runner checks the origin and current session,
then shows progress with **Stop question run** and **Download results** controls.
Keep the tab open. Download the JSON when finished and provide it for review.
The browser sends its normal session cookie; no session value or password is
exported. The CSRF token is used exactly as by the existing application client.

The run stops on the first request error, non-completed job, user stop or
five-minute question timeout. Submission errors are never retried automatically:
a timed-out POST may already have created the job. Request/thread identifiers
are retained in the output for that case. A polling failure likewise leaves the
known job ID in the output; inspect that investigation before starting another run.
The Stop button cancels only this runner's currently known job, after the current
HTTP request returns (requests have a 30-second timeout).

The public API returns assistant text and reporting evidence, but not the complete
raw tool-call trace. Expected routes are review hypotheses, not automatic pass/fail
scores. This tests the currently deployed version, not unpublished local changes.
An owner run cannot establish denied-role behavior. Evaluate financial claims
against returned evidence rather than assuming a completed job is correct.
