# Current task

Continue on draft PR #44: prepare execution against existing `ketso-student-staging`,
identify credential availability without exposing values, and verify isolation/retention scope.
Reviewed implementation commit: `70417b446c81d05dc12753a0d749d0b5dd2e06bf`; fetched main
remains `c98c0fe`. This continuation changes documentation only.

Authorized: read-only preparation and PR updates. Remote writes still require separate approval.
No merge, deployment, email, activation, publication, live database writes, credential creation,
permission changes or settings changes. The remote CLI is NOT a read-only preflight command.

Readiness on 29 November 2026: no required KETSO_STAGE4 or standard Cloudflare credential
variables are present; environment metadata has no secret/identity bindings. Network policy
excludes api.cloudflare.com. No values were exposed and no remote request was attempted.
Actual database UUID/isolation and token authority therefore remain unverified. The existing
locally tested guards are confirmed by code inspection, not claimed as live verification.

Exact operator sequence and proposed one-run 62-row retention scope are in
[EMAIL_STAGE4_HARNESS.md](EMAIL_STAGE4_HARNESS.md#execution-readiness--29-november-2026).
Before write approval: select a permitted host, verify staging vs production UUIDs/bindings,
identify/inject an existing approved D1 credential, inspect schema, and name the operator,
retention custodian/review date and private report destination. No automatic cleanup or rerun.

Owner confirms Stage 2 checks complete: Cloudflare c98c0fe, Zapier v3 published, production
bindings confirmed, agentic management off, webhook secret updated. Signing-key rotation was
declined; potentially exposed signing-key risk remains unresolved. These are owner reports,
not agent remote verification. See [HANDOVER.md](HANDOVER.md); do not conflate webhook and
signing keys or infer Zap activation from publication.

Runbook: [EMAIL_STAGE4_HARNESS.md](EMAIL_STAGE4_HARNESS.md). Defaults to disposable SQLite;
optional adapter pins the existing `ketso-student-staging` D1 name/UUID and needs explicit
future staging-write authorization. Delivery and durable SDK are simulated; no hosted Zapier,
Zoho or Pages request occurs. Fresh fixture keys never reuse deployed secrets. Remote fixtures
are retained with a private report; no migrations or cleanup are executed.

[ACCEPTANCE.md](ACCEPTANCE.md) retains launch gates. The existing
[workflow registry](../workflow-registry.csv) remains the sole inventory.
Local validation: 16 harness scenarios passed; full `npm test` passed 181 tests with zero
failures/skips (including eight new adapter/isolation checks). The original 173 tests remain
included. No remote D1 or hosted workflow acceptance was executed. API batch contract was
checked against Cloudflare's generated SDK source; remote compatibility remains unverified.
