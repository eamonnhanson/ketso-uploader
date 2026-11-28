# Current task

Implement and locally test an isolated Stage 4 email acceptance harness using existing staging
infrastructure, record Stage 2 owner evidence and declined signing-key rotation, open a draft PR.
Base: fetched main `c98c0fe` (PR #43). No application route or production workflow changes.

Authorized: harness implementation, local synthetic tests, documentation, branch push and draft
PR. Not authorized: merge, deploy, production activation, real email, publication, live database
writes, setting/connection/secret changes. The optional existing-staging-D1 adapter is prepared
but NOT executed. Keep both application flags false; do not alter Zap activation state.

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
