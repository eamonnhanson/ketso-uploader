# Isolated Stage 4 harness

> Superseded direction: management now chooses [direct production activation](ACCEPTANCE.md).
> Pilot/allowlist requirements and the optional remote D1 test below are not launch requirements.
> Retain this as historical/reference detail only; do not execute or extend test infrastructure.


> Priority update — 29 November 2026: use [practical launch acceptance](ACCEPTANCE.md).
> The optional 62-row remote D1 run and further test infrastructure are DEFERRED.
> Reuse passing tests and completed operator checks. The detail below is reference material,
> not an instruction to run another test matrix or provision credentials before the UI path.
> Essential signature/replay, privacy and approval gates still apply.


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

## Execution readiness — 29 November 2026

PR #44 remains draft/unmerged. Reviewed harness commit: `70417b446c81d05dc12753a0d749d0b5dd2e06bf`.
This follow-up prepares execution only; no remote request, query or write was attempted.
The earlier 181 passing tests and 16 local scenarios are reused; no runtime change requires
repeating them for this documentation update.

### Available credential and network evidence

Presence-only inspection found none of `KETSO_STAGE4_ACCOUNT_ID`,
`KETSO_STAGE4_DATABASE_ID`, `KETSO_STAGE4_API_TOKEN`, `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_KEY` or `CLOUDFLARE_EMAIL` in the execution process.
No values were printed. Environment metadata also reports no secret bindings, runtime-variable
bindings or outbound identity bindings. Its enforced network policy does not allow
`api.cloudflare.com`. This establishes absence in this environment, not absence from the
owner's Cloudflare account or password manager. No credential store contents were searched.

The older production runbook records an account token named `ketso-uploader` with only
Workers R2 Storage Bucket Item Write on `ketso-tree-photos`; that historical token is not
D1 authorization and must not be repurposed. Zapier callback/webhook credentials and the
email signing/encryption keys are also not Cloudflare D1 API credentials. Do not copy any
production email secret into the runner.

### Exact operator sequence before the write decision

1. Select the intended execution host. An operator workstation already permitted to reach
   `https://api.cloudflare.com` is sufficient; otherwise arrange a separately approved
   environment network grant for that hostname while preserving existing grants. Do not
   enable broad egress. No environment or production setting was changed in preparation.
2. In Cloudflare, select the owning account, then Workers & Pages → D1 →
   **ketso-student-staging**. Record the account ID and this database UUID in restricted
   operator evidence. Compare with the existing Pages Preview `STUDENT_DB` binding and
   confirm the production `ketso-student-production` UUID is different. Inspect only;
   do not save bindings, rerun migrations or query student rows. Keep both application
   flags false. R2 is outside this harness's scope.
3. Inspect the metadata of an existing approved Cloudflare API token in the owner's secure
   store/account. It must be active, unexpired, allowed from the execution host and permit
   D1 database metadata reads plus query writes in the correct account (D1 Edit or the
   equivalent current permission). Record permission/resource restrictions, never the value.
   D1 token permissions may be account-wide: do not claim the token is database-restricted
   merely because the runner pins a UUID. Review that broader credential scope explicitly.
   If no suitable token exists, stop for separate credential provisioning approval; do not
   create one or expand an existing token's permissions as part of this preparation.
4. Supply the three `KETSO_STAGE4_*` variables through approved secret injection on the
   chosen host. Inject a D1 API token only into the runner process/session; never paste it
   into a command argument, source, PR or chat. The code does not automatically discover or
   fall back to standard Cloudflare credentials. Keep shell tracing/debug output off.
5. Independently confirm the identity via dashboard metadata, or an authorized GET to
   `https://api.cloudflare.com/client/v4/accounts/<account-id>/d1/database/<database-uuid>`.
   Require response `success=true`, `result.name=ketso-student-staging` and exact
   `result.uuid=<database-uuid>`. Use a protected client with redirects disabled and no
   header logging. A token-active check alone does not prove database access/identity.
   No live identity check has been possible in this environment.
6. Inspect the four existing tables' schema in the D1 dashboard: `student_accounts`,
   `student_tokens`, `student_email_outbox`, `student_email_attempts`, against migrations
   001/002. Do not execute migration SQL. The runner's zero-row SELECT checks prove table
   accessibility, not complete schema compatibility or isolation of the Pages bindings.
7. Prepare a private evidence directory outside the checkout (POSIX mode 0700, or restrictive
   Windows ACLs), a new report filename and restricted failure-log destination. Record the
   approver/operator, exact reviewed PR head, target account/UUID, execution window, one-run
   budget, retention owner and review date. Review the scope below, then STOP for separate
   remote-write approval. Do not pass `--allow-staging-writes` to test readiness: the existing
   CLI has no read-only remote mode and proceeds directly from preflight into fixture writes.

After explicit approval only, execute the command in the previous section from the reviewed
PR checkout; merging or deploying is unnecessary. Do not test/replay a Zap, change email
flags or send a real message. Preserve the report on failure, do not rerun automatically,
and remove the injected API token from the operator session after the run. Never include its
value in completion evidence. A CLI acknowledgement is a guard, not a substitute for approval.

### Verified isolation boundaries and retention decision

Code review plus existing local tests establish: exact metadata name/UUID check before SQL;
fixed Cloudflare API origin; no redirects or retries; random synthetic-only fixtures;
in-process staging middleware; simulated hook, SDK and delivery; no R2, Render, Zoho or Pages
network traffic. The actual database UUID, current live bindings, token privileges and remote
D1 behavior remain unverified here. A database name alone cannot prove which app uses it.

One successful run adds **62 rows**: 15 accounts, 15 tokens, 16 outbox rows and 16 attempts.
Claims/callbacks subsequently update only those fixtures. There are no session/rate-limit,
R2/file, schema, migration or permission writes. Random account IDs and reserved `.invalid`
addresses avoid existing accounts; all synthetic account names carry the run UUID. The
ineligible outbox has no account, so its report entry must also be retained for reconciliation.
A failed run may create fewer rows, or commit rows before the response/report is recorded;
never assume a failed command left the database unchanged.

Proposed approval scope: one run against the operator-verified staging UUID, synthetic writes
only, simulated delivery only, no automatic retries, no deletion. Retain all run records,
permanent claims, the private report and restricted failure logs until an explicitly reviewed
retention decision. The operator must name the evidence custodian and review date before
approval; this proposal sets no automatic expiry/deletion date. Token expiry does not delete
rows. Fresh AES/signing/callback fixture keys are discarded at process exit, so retained
ciphertext cannot later be decrypted/replayed. Do not change that by saving production keys.

Any later cleanup is a separate approval: reconstruct the exact run-owned record set from
private evidence and account markers, account for response-loss gaps and accountless outboxes,
and preserve required claim/audit evidence. No blanket DELETE, claim reset or sample cleanup
SQL is included. Production data, unrelated staging records and the unresolved production
signing-key risk are outside the approval scope.

## Remaining acceptance

The earlier 173-test baseline and operator Stage 2 evidence are reused. This harness does not
replace hosted SDK/Relay cache and retry verification, real D1 execution, process restart
persistence, actual delivery or the full Stage 4 matrix. Existing local tests cover additional
expired-callback, stale-v1, registry mismatch and token cases; hosted versions remain pending.
No test here closes the declined production signing-key rotation risk.
