# KETSO production email workflow replacement

> Latest owner update supersedes older draft-only status below: Zapier v3 is published,
> Cloudflare is at `c98c0fe`, Stage 2 checks are complete and both application flags
> remain false. Signing-key rotation was declined; risk remains unresolved. See
> [current evidence](../codex/HANDOVER.md) and the [isolated harness](../codex/EMAIL_STAGE4_HARNESS.md).
> Publication is not proof of Zap activation or delivery; no changes to production are authorized here.


> Application PRs #40/#41 are merged and Cloudflare deployment checks passed at
> main `485248f`. This source artifact is still distinct from hosted workflow publication.
> Fresh baseline regression: 173 passed; optional official MemoryClient and hosted checks
> were not run. Earlier counts below are historical. See [current acceptance](../codex/ACCEPTANCE.md)
> and [evidence](../codex/HANDOVER.md). Do not publish or activate.


Complete paste-ready file: [student-email-production-v2.ts](student-email-production-v2.ts).
This replaces the full Next Gen code editor contents, not just a snippet. Based on management's
production v2 source pasted into the task on 28 November 2026; the chat's escaped line endings,
HTML spaces and escaped punctuation were converted to ordinary TypeScript. No secrets are
embedded. This is a draft source artifact, not a published or activated workflow.

## Preserved production contract

- Workflow name: ketso-academy-student-account-emails-production.
- Protected API by Zapier alias: production_callback_auth (KETSO Production Callback).
- Zoho alias: zoho_mail; app zoho-mail; action sendMail; actionType write.
- Sender: Info Plant N Boom<info@planteenboom.nu>.
- toAddress remains a single-element array, mailFormat plaintext, subject/content unchanged.
- Callback fixed to https://ketso-uploader.pages.dev/api/student/email/callback; same Bearer
  injection, IDs, sent/skipped statuses and provider_message_id field.
- Message-ID extraction retains the original messageId/message_id names, string/numeric
  handling, depth limit, arrays and data/result/results wrappers. No generic id fallback.
- Ineligible requests still make no Zoho call and finish with skipped, but only after authorization.
- Zoho send durable step remains named send-zoho-mail with maxAttempts: 1.
- No failed callback is added: like the supplied workflow, failures leave pending state for
  safe reconciliation. No failure handler sends mail or skips authorization.

## Security and durable replay findings

V2 requires version 2 plus signature and authorization_expires_at. Full field validation
preserves exact signed values and rejects extras. The protected connection POSTs the entire
envelope to the fixed /api/student/email/authorize endpoint. Only a fresh HTTP 200 with
matching IDs, authorized === true and the correct send/skip action permits downstream work.
All auth failures, redirects, malformed replies, expired input and timeouts stop both mail
and callback. The HMAC key stays only in Cloudflare; the workflow never verifies with a
shared signing secret in Zapier. Authorization binds the original encrypted registry message.

**Authorization and Zoho are inside one durable step**, not two independently memoized steps.
Only the resulting delivery outcome is checkpointed. The same principle applies to skipped
requests. Callback is a separate durable step, preserving safe callback-only recovery.

- Completed send + failed callback: the durable journal returns the saved outcome; only callback
  retries. The original authorization may have expired by then; no new send occurs.
- Authorization accepted + lost response, process loss before send, or uncertain Zoho result:
  incomplete step cannot obtain a second D1 authorization. It stops without resending.
- Send succeeded + journal checkpoint lost: replay enters the step but D1 rejects authorization.
  This may leave the outbox pending although mail was delivered. Reconcile the callback from
  real Zoho evidence; do not clear the D1 claim or retry the send directly.
- New execution with duplicate input: D1 denies authorization regardless of durable execution ID.
- Old v1 cached send results cannot pass the v2 outcome marker/IDs/signature checks. Do not resume
  old v1 executions under this new code; keep them stopped and reconcile individually if needed.

Reviewed official published packages (downloaded from npm; no account/API calls):
- [@zapier/zapier-durable 0.18.2](https://www.npmjs.com/package/@zapier/zapier-durable/v/0.18.2):
  README ctx.step documents memoized results, object signature and maxAttempts. Its local
  MemoryClient confirms callback recovery without repeated send/auth in this implementation.
- [@zapier/zapier-sdk 0.129.2](https://www.npmjs.com/package/@zapier/zapier-sdk/v/0.129.2):
  maxNetworkRetries: 0 disables SDK transport retries. ZapierFetchInitOptions extends
  RequestInit; fetchPlugin forwards redirect and does not add a Relay idempotency header
  unless supplied. Both fixed endpoints use redirect: manual.
- Hosted SDK 0.108.0 reportedly rejects runAction idempotencyKey. Revision 3 omits it. D1's permanent claim remains the main guard; Relay/provider internal retry behavior is an activation gate.
- Authorization intentionally has **no Relay idempotencyKey**: a new step invocation must not
  recover a previously cached successful authorization response from Relay.

The editor's pinned versions and server-side Relay/Zoho behavior still require manual review.
Do not assume the latest npm version is what the hosted runner uses. No raw provider action
should be replayed by an operator. Restrict code/connection/history editors; anyone allowed
to invoke Zoho directly can bypass workflow policy. Provider-internal delivery retries cannot
be independently proven absent by local tests, and exactly-once email delivery is not promised.

## Exact manual editor/connection checks — do not publish or enable yet

1. Keep production Zap disabled, Draft 2.1 open, ACADEMY_PORTAL_ENABLED=false and
   STUDENT_EMAIL_ENABLED=false. No migration or permission changes are needed.
2. Copy the complete TypeScript file into the draft editor. Preserve the existing Catch Hook
   and connection bindings. Do not test the Zoho step, publish the draft or activate the Zap.
3. In Workflow Manager confirm production_callback_auth still resolves to KETSO Production
   Callback and zoho_mail still resolves to the existing production Zoho account. The provided
   source proves these aliases are used; it does not expose or prove connection policy settings.
4. Inspect the protected API connection's allowed host/paths and injected authentication:
   HTTPS host ketso-uploader.pages.dev, POST /api/student/email/authorize and
   POST /api/student/email/callback, Authorization: Bearer matching the existing Cloudflare
   STUDENT_EMAIL_CALLBACK_SECRET. If the new path is excluded, extend only that path. No wildcard
   domains, new account permissions, Cloudflare API token, Zoho scope or signing key is needed.
   Never paste the Bearer credential into the TypeScript, task or trigger payload.
5. Confirm the hosted SDK honors maxNetworkRetries: 0 and redirect: manual and durable honors maxAttempts: 1. Hosted type checking reportedly accepts these options but rejects runAction idempotencyKey, omitted in revision 3. Validate the draft without sending.
   If the pinned SDK rejects them, stop and report the exact version/error; do not remove guards.
6. Confirm Relay does not cache authorization replies without an idempotency key, follows no
   redirect for these calls, and editor Auto Replay does not rerun an isolated Zoho action.
   Workflow replay must include the combined authorization/send step. Never replay only sendMail.
7. After a separately approved application deployment, a separately authorized no-send check
   can POST {} with this connection to the new endpoint while STUDENT_EMAIL_ENABLED=false.
   Expected: HTTP 503 with the disabled-email message, not 401 Unauthorized callback or 404.
   This proves header injection/path reachability without allocating a permit or touching D1.
   This check was NOT performed here. A 404 before deployment is expected and proves nothing.
8. Independently configure Cloudflare encrypted STUDENT_EMAIL_SIGNING_KEY (32 random bytes,
   standard base64; separate per environment), as described in ../student-email-authorization.md.
   Preserve AES and callback secrets; no signing key is required in Zapier. Do not enable flags.
9. Only after separate approval, coordinate application release and workflow publication, then
   controlled testing. Until then, keep this draft and production registration/email disabled.

## Tests and remaining acceptance

`npm test` executes the actual replacement TypeScript (Node type stripping), with SDK transport
and durable journal fixtures. All authorization/callback requests reach the real Pages handler
and real SQLite registry SQL. It covers eligible verify/reset, skipped, tampering, credentials,
kill switch, expiry, redirects, wrong permit, response loss, duplicate execution, provider
failure, missing message ID, lost checkpoint, callback-only replay and old journal rejection.

Strict TypeScript compilation also passed against official SDK 0.129.2, durable 0.18.2 and Zod.
An additional test runs the official MemoryClient with synthetic SDK I/O:

```sh
# Use a separately installed official package; no credentials or hosted execution needed.
KETSO_ZAPIER_DURABLE_MODULE=/path/to/node_modules/@zapier/zapier-durable \
  node --test test/zapier-email-contract.test.cjs
```

Normal tests require Node >=22.13 for stripTypeScriptTypes (the validated environment is Node24);
package.json now declares that minimum. This is a local test requirement, not a Cloudflare
runtime or deployment configuration change.
No new application/runtime dependency is added. Tests do not inspect or send real student data.
Connection/path scope and hosted versions remain manual checks, not missing workflow source.
PR #39's portal release documentation is unchanged. No merge, deployment or activation is authorized.

Prior revision validation: 169/169 full regression tests, 10/10 workflow tests with the official
MemoryClient option enabled, and strict TypeScript compilation passed. No hosted execution
or live Zoho/callback request was performed.

## Hosted draft revision 3 (28 November 2026)

Owner supplied the accepted draft source and Zapier read-only inspection. Static branch IDs and inline async callbacks replace dynamic names. Both branches retain maxAttempts: 1; authorization and send remain in one durable step. SDK maxNetworkRetries: 0 remains set; hosted SDK 0.108.0 rejects action idempotencyKey, so it is absent. Hosted type check reportedly passes. Production callback and Zoho aliases reportedly bound; staging alias not bound. Agentic management is off. Connection domain/path scope, actual runtime retry/Relay behavior and crash recovery remain unverified. Do not publish or enable pending these checks, fresh regression results and controlled no-send acceptance. Earlier test counts refer to prior source, not this revision. No provider-level exactly-once guarantee.

## Catch Hook metadata correction (28 November 2026)

The owner-reported hosted negative test on draft 2.1 revision 3 rejected the empty Catch Hook input before authorization; no delivery or callback step ran. Catch Hook adds querystring metadata. The updated draft strips only an optional empty plain object in that field before strict envelope validation, rejecting malformed/nonempty metadata and all other unknown fields. Signed values remain unchanged. The classic Zap connection test reached the deployed authorization endpoint and returned the disabled-email response after the owner restored the existing callback credential in Cloudflare and Zapier; the Next Gen draft shows both production connections bound. A valid hosted signed envelope, live replay behavior, and actual signing-key validity remain unverified. Local 170/170 tests passed for the preceding revision, not this update. Production registration/email and Zap remain off; no publication authorized. A signing key previously shared in chat should be replaced before activation; owner declined rotation for now.
