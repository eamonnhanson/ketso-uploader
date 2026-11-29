# Student email authorization v2 — draft security release

> Latest owner update supersedes older draft-only status below: Zapier v3 is published,
> Cloudflare is at `c98c0fe`, Stage 2 checks are complete and both application flags
> remain false. Signing-key rotation was declined; risk remains unresolved. See
> [current evidence](codex/HANDOVER.md) and the [isolated harness](codex/EMAIL_STAGE4_HARNESS.md).
> Publication is not proof of Zap activation or delivery; no changes to production are authorized here.


> Current status reconciliation: application main `485248f` includes merged PRs #38,
> #40 and #41; exact-SHA Cloudflare deployment checks for #40/#41 passed.
> The sections below retain historical preparation and approval records, not current
> authorization. Draft/unmerged/application-not-deployed and unsigned-dispatch claims
> are superseded for this application baseline. The Zapier workflow remains a separate
> unpublished draft; hosted acceptance and activation remain pending.
> See [workflow registry](workflow-registry.csv), [handover](codex/HANDOVER.md) and
> [acceptance gates](codex/ACCEPTANCE.md). No merge/deploy/activation is authorized now.


This branch does not deploy, migrate, enable email or change Zapier. Production Next Gen
workflow is owner-reported disabled with Draft 2.1 open. PR #39 and its release runbook
remain unchanged. Sender remains info@planteenboom.nu. D1/R2/Render infrastructure is unchanged.

## Registry and persistent claim

Inspected migrations 001/002 and the current request, dispatch, receipt and callback handlers.
No live D1 account/message rows were accessed; no Cloudflare D1 connector is available here.
Existing outbox statuses pending/failed/sent/skipped/expired are preserved. The existing
student_email_attempts.status column has no CHECK restriction, so it can store authorized.
No schema migration or new table is required. Receipt, encrypted payload, token hash, current
attempt, retry cooldown and maximum three pre-authorization attempts remain in existing tables.

Authorization is POST /api/student/email/authorize. It requires the same protected Bearer
credential as the callback plus an authenticated HMAC envelope. Neither requirement alone is
sufficient. Origin checking is bypassed only for these exact two server-to-server endpoints;
browser mutation/session controls elsewhere are unchanged. Responses remain no-store.

Checks: email enable gate and isolated staging origin; exact version/types/field set; valid
signature; both expiry timestamps; saved request and attempt; exact reconstruction of message
from AES-GCM ciphertext; current attempt; outbox not terminal; token unconsumed/unexpired and
belonging to the same account/purpose; account email matches and verified state is appropriate
(reset requires verified, verification requires unverified). Ineligible records have no account,
recipient, message or token and can authorize skip only.

A single UPDATE ... WHERE ... RETURNING id on student_email_attempts atomically claims
pending -> authorized. Its predicates recheck registry eligibility and exclude any authorized,
sent or skipped attempt for the entire outbox. A competing dispatch can supersede an attempt
only before authorization; after authorization dispatch and receipt retry both refuse it.
No separate read-then-write lock, process memory flag, lease or expiry cleanup releases a claim.
Multiple D1 workers are serialized at this write. No D1 read-replication/session assumption is
needed for correctness because the write rechecks its conditions.

200 response: {authorized:true, action:"send"|"skip", request_id, attempt_id}.
No recipient or message is echoed. Every duplicate returns 409, even if the first response
was lost. A valid HMAC with mismatched registry contents returns 403; invalid/missing HMAC
or Bearer authentication 401; expired envelope 410; disabled/unconfigured service 503;
unknown registry entry 404; invalid JSON/type/field set 400 (media type 415; size 413).
Any non-200, missing/invalid response or transport failure must STOP the Zap before Zoho and
before a skipped callback. A failed authorization must not trigger a failed callback either.

## Deterministic signature contract

Use a new independent 32-random-byte secret STUDENT_EMAIL_SIGNING_KEY, standard base64,
stored ONLY in Cloudflare. Zapier does not need the signing key. HMAC-SHA256 is lowercase
64-character hexadecimal in payload.signature. Authentication uses Web Crypto verification.

Canonical bytes are UTF-8 of JSON.stringify of this ordered array (not an object):

```text
[version, request_id, attempt_id, eligible, from, to, subject, text,
 purpose, expires_at, authorization_expires_at, callback_url]
```

- version is numeric 2; eligibility is a JSON boolean, not a string.
- IDs, sender, callback and purpose are strings; purpose is verify or reset.
- Eligible to/subject/text are nonempty strings. For ineligible envelopes those three object
  properties are absent, represented as null in the canonical array.
- expires_at and authorization_expires_at are positive safe integer Unix seconds.
- authorization_expires_at = min(token/outbox expiry, saved attempt.created_at + 600).
- callback_url is the fixed configured origin plus /api/student/email/callback.
- No whitespace is inserted between array elements. JSON escapes strings using ECMAScript
  JSON.stringify; preserve exact Unicode, case and line endings, without normalization.
- Object key order is irrelevant. Extra object fields are rejected; signature is excluded.
- The HMAC covers every field the workflow may use to send, skip or call back. Any change
  in address, subject, content, purpose, eligibility, IDs, expiry or callback invalidates it.

The Zap must forward the exact parsed object to authorization, preserving JSON types and
text. Do not stringify booleans, replace line endings or add trigger metadata to that object.
Do not accept a callback URL or authorization host from user-controlled trigger metadata.

## Delivery ambiguity and callback compatibility

Keep the existing callback path, Bearer header, request_id, attempt_id, status and
provider_message_id contract. A sent callback still requires a real Zoho provider message ID.
Skipped still requires an ineligible registry record. Both now also require prior authorization.
Successful callbacks are idempotent; failures never downgrade confirmed success. A failed
callback leaves attempt status authorized with delivery_uncertain and outbox failed: it does
NOT release the authorization. A later authenticated sent callback can reconcile it.
Callbacks may arrive after token expiry: that records delivery but never revives a token.
Callbacks remain available while email is disabled so already-sent mail can be reconciled.

Before authorization, transport timeout or hook HTTP rejection can be retried after the
existing cooldown; old superseded attempts cannot authorize. After authorization, an API
response loss, stopped Zap, Zoho timeout or missing callback means delivery is uncertain.
Never automatically resend or clear the claim. Check Zoho/Zap history under restricted access;
retry only the callback with real evidence if Zoho accepted the message. If unresolved, leave
pending/failed; a student can independently request a new email under existing account/IP limits.

This provides at-most-one application authorization per outbox, NOT exactly-once Zoho delivery.
Zapier step replay or retries from a cached successful authorization could still repeat a Zoho
send. Disable automatic replay/provider-step retries and do not manually replay the send step.
See zapier/README.md for the combined-step replay fix and official local runtime test;
confirm the hosted runtime and connection policy before activation.
If that cannot be guaranteed, email activation is blocked pending a provider-supported
idempotency mechanism or a reviewed workflow adjustment; do not claim D1 solves that boundary.
A leaked Catch Hook URL may still create Zap tasks/billing load, but unsigned input cannot
obtain a send/skip permit. Protected API connection/history permissions remain important.

## Manual Cloudflare configuration — do not apply/enable as part of this PR

Existing Production bindings/variables stay unchanged:
- STUDENT_DB -> ketso-student-production; STUDENT_PRIVATE_FILES unchanged.
- ACADEMY_PORTAL_ENABLED=false; STUDENT_EMAIL_ENABLED=false.
- STUDENT_EMAIL_ORIGIN=https://ketso-uploader.pages.dev.
- Existing encrypted STUDENT_ZAPIER_HOOK_URL, STUDENT_EMAIL_CALLBACK_SECRET and
  STUDENT_EMAIL_ENCRYPTION_KEY remain server-side; do not rotate the AES key blindly because
  existing outbox ciphertext depends on it.
- Add encrypted STUDENT_EMAIL_SIGNING_KEY only during separately approved configuration.
  Generate a separate value for each environment; do not reuse AES, callback or portal keys.

PowerShell local generation (prints only on your own terminal; never paste into chat/source):

```powershell
$ketsoSigningBytes = New-Object byte[] 32
$ketsoSigningRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $ketsoSigningRng.GetBytes($ketsoSigningBytes) }
finally { $ketsoSigningRng.Dispose() }
[Convert]::ToBase64String($ketsoSigningBytes)
[Array]::Clear($ketsoSigningBytes, 0, $ketsoSigningBytes.Length)
```

Paste into Cloudflare Pages ketso-uploader -> Settings -> Variables and Secrets -> Production
as an encrypted secret. Use separately generated Preview credentials and retain existing
branch/origin restrictions. Do not change flags or deploy without separate approval.
No migration SQL or database privilege change is required.

## Manual Next Gen Draft 2.1 changes — complete replacement available

The production v2 source was supplied in chat. The complete replacement is
[zapier/student-email-production-v2.ts](zapier/student-email-production-v2.ts); see
[zapier/README.md](zapier/README.md) for source preservation, durable replay investigation,
published SDK evidence and exact manual connection checks. The original aliases, Zoho inputs,
sender, message-ID extraction and callback contract are preserved. No Zapier connection was
inspected or changed. Authorization and sending are inside one maxAttempts: 1 step, so a
previously cached authorization cannot be reused independently of the send outcome.

Manual configuration:
1. Preserve the Catch Hook, actual Zoho Mail connection, fixed sender, send action fields,
   original success/message-ID extraction and existing authenticated callback action.
2. Immediately after trigger validation, invoke API by Zapier using production_callback_auth:
   POST https://ketso-uploader.pages.dev/api/student/email/authorize, Content-Type application/json,
   body = exact v2 envelope. It must inject the existing Authorization Bearer header without
   exposing the secret to workflow source or payload. Never follow redirects.
3. Verify HTTP 200, authorized === true, matching request_id/attempt_id and matching action.
   Only send allows the existing Zoho action; only skip allows its existing skipped callback.
   All failures stop. Do not treat a cached response as fresh authorization for a new Zap run.
4. Preserve real provider-ID extraction and success callback. Failures AFTER authorization may
   post failed with the same existing protected connection, but must never re-enter Send Email.
5. Check whether production_callback_auth is allowed to POST to the new path on the same host.
   Server-side the same credential suffices; no Cloudflare account/API permission is needed.
   If the connection is path-scoped, add only /api/student/email/authorize on this exact origin;
   preserve /api/student/email/callback. No wildcard hosts or read/admin permissions. If the
   connection cannot safely target both paths, document that blocker before changing it.
6. Review Next Gen automatic retry/replay behavior and restrict editors/task-history access.
   Keep the Zap disabled and both application flags false until separately approved controlled
   testing and coordinated deployment. Existing v1 queued runs cannot pass authorization.

## Rollout, rollback and tests

Do not roll back to unsigned dispatch while email is enabled. Disable email and Zap first;
retain all attempt records. No cleanup may reset authorized states or delete their replay
history. Restore compatible application code under approval while keeping flags false.
PR #39 stays independent; this branch changes no release runbook for the portal deployment.

Synthetic tests cover HMAC independently checked with Node crypto, every security-relevant
field mutation, missing credentials/signature, registry mismatch, expired or consumed tokens,
eligibility changes, disabled email, skipped requests, duplicate/stale callbacks, uncertainty
and retry blocking. Twenty concurrent calls and twelve independent persistent SQLite
connections each produce exactly one permit; a fresh worker/connection cannot replay it.
These validate SQLite semantics locally, not an executed production D1 test. Real D1 and
actual Zapier/Zoho acceptance require later authorization; no emails were sent here.

Validation: 160 automated tests and all five existing synthetic browser check scripts passed.
The persistent concurrency test uses twelve independently opened SQLite connections plus a
fresh worker restart. A simulated lost database response after a committed claim cannot
release it. No production data, environment variables or live Zap actions were accessed.

## Hosted editor compatibility update

Draft 2.1 revision 3 uses static step IDs and keeps authorization with send in a single maxAttempts: 1 step. Hosted SDK 0.108.0 reportedly rejects runAction idempotencyKey; accepted source omits it. D1 permanent claim and disabled SDK network retries remain. Hosted type acceptance does not prove retry semantics or connection scope; verify before activation. See zapier/README.md. Previous test counts are historical pending rerun against revision 3.
