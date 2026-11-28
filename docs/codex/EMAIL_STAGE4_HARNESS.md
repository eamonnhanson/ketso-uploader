# Isolated Stage 4 harness

The harness runs reviewed Pages email handlers, staging middleware and the v2 workflow source
locally. Delivery, hook transport, protected-connection injection and durable journaling are
simulated. The default database is disposable SQLite. An opt-in adapter is prepared for the
existing **ketso-student-staging** D1 database; it has NOT been run against Cloudflare.
No new Worker/Pages project, public test endpoint, R2 bucket, Zap or provider connection is needed.

This is a partial Stage 4 implementation, not hosted Zapier/Zoho acceptance. See
[the procedure](EMAIL_SECURITY_ACCEPTANCE.md) and [remaining gates](ACCEPTANCE.md).
The [existing registry](../workflow-registry.csv) remains the only workflow inventory.

## Run locally (authorized)

```sh
npm run test:email-stage4
npm test
```

Requires Node >=22.13. No production/staging service credentials are needed in local mode.
Sixteen scenarios exercise verify/reset simulated delivery, duplicate callback and execution,
skip plus empty metadata, bad signature/credential/disabled gate/metadata/field/expiry,
twelve simultaneous claim requests, response loss, provider timeout, missing message ID,
lost checkpoint, callback-only recovery and redirect rejection. Newly generated fixtures
use `stage4-<uuid>@example.invalid`. No message can be delivered to that reserved domain.

The production workflow file is never modified. In memory, exactly three fixed production
origin occurrences are adapted to the existing staging origin, and two connection aliases
are replaced with simulated ones. The sink validates action, sender, recipient and content;
it returns a **stage4-simulated-** ID, never evidence of real provider acceptance. Production
source origin drift fails before fixture writes. Source SHA-256 is recorded for comparison.

The SDK is a fake, not an authenticated Zapier client. Requests go through actual middleware
and Pages handlers in process; no HTTP request is made to either Pages origin. Application
`fetch` only accepts the fake hook and captures it in memory; all other destinations throw.
Only the separate D1 adapter retains native fetch, pinned to api.cloudflare.com and the
metadata-verified database ID. It never follows redirects or retries an ambiguous write.
Run this standalone, not embedded in a server: application fetch is temporarily overridden.
This is test containment for the reviewed source, not a sandbox for malicious code.

The isolated in-memory environment sets staging=true, portal=false and email=true to reach
signature/claim logic. It does not read, change or enable any deployed flags. AES, signing and
callback keys are freshly generated per fixture, held in memory and never inherited from
production, process environment or the declined production key. No live signing-key rotation
occurs. The public staging email gate may remain false throughout a future D1-only run.

## Prepared existing-D1 mode (NOT executed; approval still required)

This mode writes synthetic data to the existing staging database through the Cloudflare API,
while handlers/workflow still execute locally. It requires no deployment or email activation.
It is useful for real D1 SQL/claim behavior, not Workers edge, deployed bindings, hosted
Relay/durable behavior, production connection policy, Zoho retries or inbox delivery.
R2 is not used for email acceptance and the existing private staging bucket remains untouched.

Before execution, approve the staging write scope and retention plan; independently confirm
that the intended database ID belongs to `ketso-student-staging`, not production or a copied
name. Use a narrowly scoped operator credential with D1 read/query-write access as supported
by Cloudflare; do not expand permissions or create a credential in this task. Keep secrets
out of shell history/source/chat; use the operator's approved secret injection mechanism.

Required variables (values must never be pasted into the PR):

- `KETSO_STAGE4_ACCOUNT_ID`: the confirmed Cloudflare account ID.
- `KETSO_STAGE4_DATABASE_ID`: the existing staging D1 UUID.
- `KETSO_STAGE4_API_TOKEN`: the authorized operator's protected API credential.

Future approved command; do NOT run as part of preparation:

```sh
node scripts/check-email-stage4.cjs --staging-d1 --allow-staging-writes \
  --report /absolute/private/path/new-stage4-report.json
```

The report path must be absolute and new; the runner creates it with mode 0600 before remote
access. On Windows, also restrict directory/file ACLs. Keep the file outside the repository.
Remote mode first GETs database metadata and requires both the exact staging name and matching
UUID. A mismatched database, redirect or error aborts before SQL. It checks existing table
shapes with zero-row SELECTs and runs no migration. The REST batch body follows Cloudflare's
[generated query API contract](https://github.com/cloudflare/cloudflare-typescript/blob/main/src/resources/d1/database/database.ts)
(`{batch:[{sql,params}]}`). Adapter request/response handling is locally mocked and tested;
actual API compatibility and D1 semantics remain unverified until an approved run succeeds.

No existing account is selected or altered. Each run creates 15 synthetic accounts, 15 token
rows, 16 outbox rows and 16 attempts; one skip fixture has no account/token. Account names are
`stage4:<run UUID>`, passwords cannot be used for normal login, and the reset fixture's verified
state is seeded only on its newly created synthetic account. It does not test the real
verification/login/password reset UI, session revocation or account onboarding flow. All
subsequent reads/writes use freshly generated fixture IDs. Existing schemas and unrelated
records are preserved. Per-run queue batches use the API batch operation; no automatic retry
occurs on transport loss. Remote transaction behavior still needs actual D1 acceptance.

## Evidence and retention

The private incremental report contains run UUID, source hash, timestamps, mode, case outcomes, HTTP statuses, simulated-send counts and
synthetic account/outbox/attempt IDs. Outbox status is recorded where queried; null means
not observed by that case, not absence of a record. It contains no email addresses, secrets, bodies,
signatures, receipts or tokens. Normal console output is counts and simulation status only. On dispatch failure, existing
application diagnostics can include synthetic correlation IDs; keep failure logs restricted too.
A passed case is recorded only after assertions complete; a failed run exits nonzero.
A request can commit before its response is lost, so the report may be incomplete on a remote
failure. Preserve it, stop and reconcile via the unique synthetic account/run marker and
operator audit evidence rather than repeating the command blindly.

Local SQLite is discarded on close. Remote records and permanent claims are retained; there
is no automatic cleanup, bulk DELETE, resend or claim reset. Ephemeral fixture keys are not
saved, so retained synthetic ciphertext cannot be decrypted/retried after process exit.
Never feed these fixtures into a real Zap. Any later retention cleanup must be explicitly
approved, scoped to this run's synthetic records, and preserve the audit/claim evidence;
do not delete unrelated staging rows or weaken the production claim policy.

## Remaining acceptance

The earlier 173-test baseline and operator Stage 2 evidence are reused. This harness does not
replace hosted SDK/Relay cache and retry verification, real D1 execution, process restart
persistence, actual delivery or the full Stage 4 matrix. Existing local tests cover additional
expired-callback, stale-v1, registry mismatch and token cases; hosted versions remain pending.
No test here closes the declined production signing-key rotation risk.
