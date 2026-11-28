# Release acceptance

This is the acceptance checklist, not another workflow registry. See
[workflow-registry.csv](../workflow-registry.csv) for release state and
[HANDOVER.md](HANDOVER.md) for exact evidence and provenance.

## Verified within this audit

- [x] Latest main baseline includes merged PRs #38/#40/#41.
- [x] Cloudflare reports successful deployments for exact #40/#41 merge SHAs.
- [x] Full local baseline regression: 173 passed, zero failures/skips, including
  Catch Hook metadata, authorization denial, replay and callback fixtures.
- [x] Read registry, email authorization/Next Gen contract and release runbooks;
  reconcile stale draft/deployment claims without changing application code.

These checks do not establish hosted acceptance. Earlier five browser-script passes and
SDK type checks are historical results, not fresh results from this audit.

## Pending deployment acceptance

- [ ] Independently verify canonical production serving SHA and current flags; GET capabilities
  must report registration_available=false and email_enabled=false. Proxy blocked this audit.
- [ ] Root/five destinations and course browsing render; disabled registration/email messaging
  is clear; legacy uploader/gallery/course/points/tutor flows work.
- [ ] Authorized existing-account login/private workspace and separate staff access work;
  draft/file isolation, cross-account denial, visibility revocation and staff corrections pass.
- [ ] Verify current backend deployment and retain a compatible rollback reference before
  any later change. Historical rollback references are not a new rollback authorization.

Read-only checks may proceed under audit scope where accessible. Any live test that writes
records, uses credentials, triggers AI or sends mail requires its own authorized scope.

Use [the controlled email security procedure](EMAIL_SECURITY_ACCEPTANCE.md) to plan and
record future scoped tests. Preparation alone closes none of the gates below.

## Email activation gates — no activation authorized

- [ ] Replace the reportedly chat-exposed signing key with a new independent Cloudflare-only
  key under explicit authorization; verify validity and environment separation. Preserve AES.
- [ ] Confirm protected production connection aliases, exact host/path scope and Bearer
  injection for authorize/callback. Prior classic disabled-gate success is partial evidence;
  it does not prove the Next Gen valid-envelope path.
- [ ] Validate the deployed v2 contract with the actual hosted draft and approved synthetic
  valid envelopes; verify send/skip, invalid input, expiry and replay behavior on real D1.
- [ ] Verify hosted SDK maxNetworkRetries:0, durable maxAttempts:1, manual redirects and Relay
  non-caching of authorization; no independent action replay or provider retry can bypass
  authorization. Include response/checkpoint loss and callback-only recovery.
- [ ] Review workflow/connection/history access, retention and operational replay restrictions;
  do not resume old v1 executions or clear permanent claims.
- [ ] Separately authorize coordinated workflow publication, application email activation and
  controlled verification/reset/send/callback acceptance. Successful Pages deployment alone
  does not publish the workflow. Production Zap and email remain disabled meanwhile.

## Portal/public-launch gates — no activation or announcement authorized

- [ ] Controlled canonical linkage, mismatch/duplicate denial, selected-course enrolment,
  genuine cohorts, consent propagation and withdrawal pass with approved test identities.
- [ ] Actual application AI inference passes educational/adversarial checks, labelled
  illustrative figures, grant-guarantee refusal, safe failure and saved-question behavior.
  Playground acceptance is insufficient; AI remains mandatory for launch.
- [ ] Production tutor authentication, profile linking, attachments/privacy and staff correction
  accepted; exception-review/operations owner assigned.
- [ ] Resolve or explicitly accept remaining deployer/history/2FA/access and retention audits;
  document backup recovery limitation and separate backend TLS/driver review.
- [ ] Obtain distinct portal/email activation and public-launch approval after evidence review.

## Boundaries

No merge, deploy, rollback, activation, Zap publication, real email, migration, grant,
secret/configuration change or production data mutation is authorized by this documentation
work. Completed migrations must not be repeated. Keep both flags false and Zap disabled.
No historical runbook approval supersedes the current task's restrictions.
