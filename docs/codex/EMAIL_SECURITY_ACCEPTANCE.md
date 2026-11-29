# Controlled email security acceptance procedure

> Superseded direction: management now chooses [direct production activation](ACCEPTANCE.md).
> Pilot/allowlist requirements and the optional remote D1 test below are not launch requirements.
> Retain this as historical/reference detail only; do not execute or extend test infrastructure.


> Priority update — 29 November 2026: use [practical launch acceptance](ACCEPTANCE.md).
> The optional 62-row remote D1 run and further test infrastructure are DEFERRED.
> Reuse passing tests and completed operator checks. The detail below is reference material,
> not an instruction to run another test matrix or provision credentials before the UI path.
> Essential signature/replay, privacy and approval gates still apply.


> Current update: owner confirms Stage 2 complete, Cloudflare `c98c0fe`, Zapier v3
> published, production bindings confirmed, agentic management off, webhook secret
> updated and both application flags false. Signing-key rotation was declined; risk
> remains unresolved. See [HANDOVER.md](HANDOVER.md). Earlier draft/preflight wording
> below is historical, not a request to repeat completed operator checks.
> Local Stage 4 implementation is now authorized; [the isolated harness](EMAIL_STAGE4_HARNESS.md)
> prepares use of existing staging D1 with no real delivery. Remote execution remains unrun.


Prepared against main `c866d1451a336bdf7476c144d2d2054619b8123c` (documentation PR #42).
Application security baseline remains #40/#41. This is a procedure, not evidence that
hosted tests passed and not permission to execute them. Only local tests and documentation
preparation are authorized now. No deployment, activation, publication or live request is
performed by this procedure's preparation.

[ACCEPTANCE.md](ACCEPTANCE.md) owns launch gates; [workflow-registry.csv](../workflow-registry.csv)
is the sole workflow inventory. Follow the existing [authorization contract](../student-email-authorization.md)
and [Next Gen source/connection contract](../zapier/README.md); do not create a second workflow.

## Stage 1 — local verification (authorized now)

Use Node >=22.13. Run from the repository root:

```sh
npm test
# Focused rerun only if troubleshooting or the workflow changes:
node --test test/zapier-email-contract.test.cjs
```

The suite executes the actual replacement TypeScript with mocked SDK transport and a local
SQLite registry. It covers signature/credential rejection, permanent claims, independent
SQLite connections, metadata handling, replay, provider ambiguity and callbacks. No real
student records, service credentials or network delivery are needed. Do not substitute
production endpoints or credentials into the fixtures.

Optional: the existing `KETSO_ZAPIER_DURABLE_MODULE` test can use separately installed official
`@zapier/zapier-durable` as described in the Next Gen README. Record its exact version and
whether it ran; normal suite success does not imply that optional test ran. Neither local
MemoryClient nor TypeScript acceptance proves hosted Relay/Zoho retry semantics.

## Stage 2 — operator preflight (future scoped authorization)

Before any hosted execution, record the operator, approver, test window, exact application
SHA/deployment, hosted source revision/hash, SDK/durable versions and approved environment.
A Pages source artifact is not proof that the hosted workflow contains that source.

1. Independently inspect current serving deployment, both application flags and Zap state.
   Keep `ACADEMY_PORTAL_ENABLED=false`, `STUDENT_EMAIL_ENABLED=false` and production Zap disabled.
   Prior owner attestations and old screenshots are historical evidence only.
2. Inspect existing `production_callback_auth` and `zoho_mail` bindings without exposing
   credentials. Check the protected API connection allows only the intended HTTPS origin
   and authorize/callback POST paths; credentials are injected by the connection.
   Do not change scope or connections under inspection-only authorization.
3. Compare the actual hosted draft to `docs/zapier/student-email-production-v2.ts`.
   Confirm combined authorization/send and authorization/skip steps, static IDs,
   `maxAttempts: 1`, SDK `maxNetworkRetries: 0`, `redirect: manual`, no authorization
   idempotency/cache key and no standalone replay of `sendMail`. Hosted SDK 0.108.0
   reportedly rejects action idempotencyKey; do not silently add or remove guards.
4. Obtain evidence of Relay non-caching, redirect behavior and provider internal retry
   policy. Identify who can replay actions or access trigger history. Type checking and
   a single successful run do not resolve these questions. Unknown behavior blocks activation.
5. The reportedly chat-exposed signing key must be replaced under separate configuration
   approval before valid-envelope acceptance/activation. It stays Cloudflare-only, independent
   per environment. Preserve AES/callback secrets and encrypted outbox history. Any settings
   application requiring deployment needs explicit deployment approval too.
6. Record compatible rollback and incident authority. Do not rerun migrations/grants or
   treat an old pre-v2 rollback reference as safe for enabled email.

## Stage 3 — disabled-gate check (future explicit no-send authorization)

This stage uses a protected connection and may create a Zap task/history entry; it is not
covered by the present documentation request. Do not test the Zoho action or invoke the
whole workflow with an eligible signed envelope.

After independent confirmation that production email is false, use only the protected API
connection to POST JSON `{}` to the fixed production `/api/student/email/authorize` endpoint,
with `Content-Type: application/json` and redirects disabled. No credential in the body/source.

Expected: HTTP 503 with the specific disabled-email message and `Cache-Control: no-store`.
The code checks Bearer authentication first, then the email gate, before envelope validation
and registry SQL. A generic 503 is insufficient: missing callback configuration or missing
bindings can also fail. A 401 indicates credential mismatch; 404 indicates wrong route/source;
redirect, 200 or any unexpected response stops testing. Never follow a redirect with credentials.
If separately approved, one omitted-Bearer request should return 401 when the callback secret
is configured. Do not alter the saved protected connection to manufacture this negative case.

Record that this proves only route reachability, credential injection and the disabled gate.
It does not prove HMAC validity, signing-key validity, D1 claims, valid-envelope handling or
send/skip behavior. Confirm no downstream Zoho or callback execution. Do not post a synthetic
callback in production: callbacks can mutate records even while email is disabled.

## Stage 4 — valid-envelope and replay acceptance (not authorized now)

A valid permit cannot be tested with email false. Enabling email permits real dispatch;
portal=false alone does not isolate legacy auth/recovery routes. A disabled Zap or editor
"test" button is not a no-send guarantee. There is no assumed recipient allowlist or dry-run
switch in the current application.

Before this stage, obtain explicit approval for the exact environment, configuration changes,
source deployment/publication if needed, synthetic identities, dedicated inboxes, number of
messages, D1 writes/reads, fault injection, cleanup and stop authority. Prefer an approved
isolated setup with separate D1/R2/keys/connections and controlled delivery. The supplied
workflow has fixed production endpoints: do not point staging data at it or silently rewrite
hosts. Any isolated adapter/harness must be reviewed separately and cannot prove production
connection policy. The prepared local runner and existing-staging-D1 adapter are described in
[EMAIL_STAGE4_HARNESS.md](EMAIL_STAGE4_HARNESS.md); neither tests hosted Zapier execution.
If isolation cannot be established, remain blocked until a specifically approved controlled
production window and containment plan exist; do not broadly enable email just to test it.

Generate fixtures through approved application paths in that environment, with synthetic
accounts and fresh request/attempt records. Never fabricate a signed payload unrelated to
registry state, manually verify real accounts, or put signing keys in Zapier. Capture a
fresh envelope only in restricted tooling; tokens, recipients and envelopes stay out of PRs,
chat, screenshots and shared logs. Use a separate fixture per destructive/consuming case.
The authorization window is at most ten minutes and also bounded by token expiry.

| Case | Expected result and evidence |
| --- | --- |
| Eligible verify and verified-account reset | Fresh 200 permit with matching IDs/action; exactly one observed Zoho invocation, real provider message ID and authenticated sent callback; outbox sent. Test link single use/expiry and reset session revocation within approved scope. |
| Ineligible recovery | Fresh skip permit; zero Zoho calls; authenticated skipped callback; no recipient/message/token fields and no browser account disclosure. |
| Empty `querystring: {}` | Only this metadata is removed before strict validation; signed field values/types unchanged; normal send/skip contract holds. |
| Nonempty/malformed metadata, unknown fields, wrong version/types | Workflow stops before authorization where locally validated; no mail or callback. Direct API rejection follows exact validation order. |
| Missing/wrong Bearer or signature; tampered signed content | No permit or downstream work. API authentication/signature rejection is 401 for otherwise well-formed fixtures. |
| Expired envelope; validly signed unknown/mismatching registry fixture | 410 for expired; 404 for unknown; 403 for reconstructed-message mismatch. These require approved fixture tooling; do not re-sign production envelopes or edit production records to force cases. |
| Duplicate/concurrent authorization while fresh and eligible | One 200 claim total, others 409; at most one send. Record attempt/outbox linkage. Expired or consumed-token cases may reject earlier; do not demand 409 after expiry. |
| Consumed token, changed eligibility, stale attempt | No fresh permit or downstream work; registry predicates reject the request. |
| Wrong permit IDs/action, redirects, malformed response or transport failure | Stop before Zoho and callback. Use an approved isolated fault harness, never redirect a live credential or break production configuration. |
| Claim committed but response lost; crash before send | Claim remains consumed; restarting combined step cannot obtain a new permit; no resend. |
| Zoho timeout/missing message ID or lost send checkpoint | Delivery uncertain; no automatic resend or released claim. Replay of incomplete step must reauthorize and fail. Provider evidence, not the timeout, determines whether mail arrived. |
| Completed send with failed callback | Resume the same durable execution: saved outcome retries only callback, no extra authorization/send, including after envelope expiry. Never replay the raw send action. |
| Duplicate callback, failed-after-sent and stale v1 journal | Success callbacks idempotent; confirmed sent not downgraded; stale v1 outcomes cannot bypass v2 checks. Callback cannot revive expired tokens. |

Fault cases remain local-only unless an isolated hosted harness and fault scope are explicitly
approved. Do not simulate failures by rotating production credentials or disabling services.
Record API status, authorization claim outcome, SDK action count, provider evidence and callback
state together: a hook 2xx, provider ID alone or one delivered email is insufficient proof.
At-most-one application authorization is the guarantee; exactly-once provider delivery is not.

## Stop, recovery and evidence

Stop at any unexpected recipient, extra send, unverified retry/cache behavior, leaked secret,
wrong environment, missing provider ID or unaccounted authorization claim. Suspend further
manual tests immediately. Under the preapproved incident scope, stop the Zap/disable email;
otherwise request the operator's intervention. Disabling email cannot cancel an already
in-flight Zoho action. Inspect in-flight runs without replaying them.

Never clear `authorized`, delete claim history, rotate AES, rerun migrations or resend an
uncertain outbox. If restricted Zoho history proves acceptance, reconcile only the callback
with the real provider ID under approval. Otherwise retain uncertainty for operator review.
Do not invent a provider ID or mark delivery sent based on a hook receipt. Preserve test audit
history; cleanup must follow its own approved retention scope, not blanket SQL deletion.

For every executed case record: case ID, time/timezone, operator/approval reference, environment,
application SHA/deployment, hosted revision/versions, redacted execution/evidence reference,
expected versus actual status, send count, final registry state and pass/fail/blocked result.
Keep request/attempt/provider IDs in restricted operational evidence; publish only redacted
references and conclusions. No credentials, signed payloads, links or personal data in this repo.

Stage 2 is owner-confirmed complete; Stage 4 hosted execution remains NOT RUN. After a future authorized window, return to the
approved disabled state, account for in-flight work, and record outstanding uncertainty.
Passing tests does not grant workflow publication, production activation or public-launch
approval. Update the existing acceptance checklist/registry with evidence only; obtain those
separate decisions explicitly.
