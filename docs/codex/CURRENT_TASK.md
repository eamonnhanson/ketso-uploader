# Current task

Fix actual AI tutor failure, not new test infrastructure. Production D1 read-only operator evidence: four question submissions all ai_status=failed, ai_answer NULL. Cloudflare dashboard shows production AI binding and nonempty approved information, model usage 92.7 neurons account-wide. This does not prove individual successful requests. Code in functions/_shared/student-content.js catches all errors silently; route persists failed status. Diagnose and correct request/response handling using current official model docs https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/ and https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/. In particular investigate reasoning consuming the 700 completion-token budget; documented chat_template_kwargs.enable_thinking=false may be appropriate. Verify supported params and finish reasons. Check plan compatibility https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/; do not assume plan or change billing/model without evidence and approval. Add safe bounded diagnostic codes (no raw errors, prompts, student data, answers, secrets or reasoning logs). Preserve educational guardrails, privacy, staging isolation, existing D1 and staff correction. Ensure frontend shows actual failed state clearly after refresh. Prefer smallest reliable fix, focused local tests for response shapes and errors; no broad test reruns or new harness. No live AI calls, remote writes, migrations, automatic retry/backfill, settings changes, merge or deploy. Open draft PR, report what is proven vs hypothesized and exact next live check. Preserve existing security/acceptance gaps and sole registry. User authorizes runtime edits on feature branch only, superseding stale docs-only scope; preserve current production settings. PR #47 merged f9de5b6 and interface observed live; question submission and private draft persistence work, actual AI answer does not. No unrelated UX changes.

## Diagnosis and fix candidate — 29 November 2026

Starting task commit: `9392d6a`, based on main `f9de5b6` (merged #47). The four failed
rows, binding/knowledge presence and account-wide usage are operator-reported evidence,
not a fresh provider inspection by this task. Neither the usage total nor the old silent
catch identifies the cause of those four failures.

Official sources freshly read:
- [Gemma model contract](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/):
  supports messages, max_completion_tokens, temperature, stream, store and chat_template_kwargs.
- [Workers binding guide](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/):
  explicitly uses `chat_template_kwargs: {enable_thinking: false}` for this model and shows
  direct `choices[0].message.content` with finish_reason `stop`. Wrangler local inference
  still invokes the live account; it was not used.
- [Official model schema](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/workers-ai-models/gemma-4-26b-a4b-it.json):
  finish reasons are stop, length, tool_calls, content_filter and function_call. Usage can
  contain reasoning-token counts; neither those counts nor reasoning content is logged here.
- [28 July plan notice](https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/):
  this Gemma model is explicitly listed as still available on Workers Free. The notice does
  not establish this account's access, quota or current plan; no billing/model change is justified.

Proven code findings: the request omitted the documented thinking-off option; incomplete
`length` output could be presented as generated if it contained partial text; all failure
causes were indistinguishable. Thinking consuming the 700-token budget is a plausible cause
of empty output, not a proven diagnosis of the four production failures. Binding access,
capacity, latency and other provider errors remain possible.

The candidate disables thinking, retains the existing model/700-token cap/temperature and
non-streaming/non-storage settings, and rejects truncated, refused, filtered, tool-call and
malformed output. Direct chat responses and the existing legacy string `response` remain
supported. It never falls back to reasoning/tool output. Educational instructions and notice,
question-only input, D1 status persistence, staff correction and staging isolation are unchanged.
No automatic retry/backfill was added; historical failed questions are not reprocessed.

Failure logging emits only `student_ai` plus one fixed code per attempt:
`configuration_missing` (unavailable), `invalid_response`, `invalid_content`, `empty_content`,
`completion_limit`, `content_filtered`, `refused`, `unexpected_tool_call`, `unexpected_finish`,
`provider_access_denied`, `provider_rate_limited`, `provider_timeout`, or `provider_request_failed`.
Provider categories use only allowlisted numeric HTTP status values when available. A binding
exception without such a status stays generic. No IDs, raw errors, prompts, approved knowledge,
answers, reasoning, tokens or credentials are logged or added to the student API/DB schema.
Frontend refresh now explicitly says “AI answer failed” while retaining the question/staff reply.

Local evidence: 8 focused tests passed with
`node --test --test-name-pattern='AI|Gemma|isolated staging uses' test/student-workspace.test.cjs`.
Covers request parameters, supported/malformed responses, truncation, blocks, exceptions,
bounded log contents, privacy, D1 failed/null persistence, no retry and staging isolation.
`node scripts/check-student-workspace.cjs --ai-status` passes mocked pending → failed → generated
refresh and retained staff correction without resubmission. `git diff --check` passes.
These are synthetic local checks, not live inference or semantic-quality acceptance.

## Exact next live check — separate authorization required

1. After separately approved merge/deployment, record the actual serving commit/deployment.
   Confirm the existing production AI binding and approved knowledge; do not change settings,
   billing, model or secrets. Use existing application logs; do not enable payload logging.
2. Under explicit approval for one synthetic production question, sign in with the approved
   test identity and send “What should I do if the approved KETSO information does not answer
   my question?” once, private, with no attachment or sensitive data. Do not replay old failures.
3. Use Refresh answers (read-only) and inspect that new row only via the existing operator
   read-only workflow. Expect ai_status=generated, nonempty ai_answer, public=0, visible
   educational/non-donor notice and a staff referral when facts are missing. Confirm the UI
   shows the persisted answer and retains any existing staff correction. Record status and
   redacted outcome, not student content or raw provider responses.
4. If failed, record only the fixed diagnostic code and deployment/time. `completion_limit`
   demonstrates truncation of that attempt, not necessarily reasoning; access/rate/timeout
   codes point to corresponding operator checks. A generic binding error requires operator
   account/service investigation without copying raw errors. Pending alone can reflect
   waitUntil interruption and is not success. Stop after the single attempt; no automatic
   resend, quota/billing change or backfill. Broader adversarial/privacy launch gates remain open.

No live AI, emails, remote data writes, migrations, settings changes, merge or deployment were
performed. Existing signing-key risk and other acceptance gaps remain unresolved.
