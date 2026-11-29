# Current task

Prioritize practical launch acceptance on PR #44. Prepare one contained registration/email
transaction for one privately approved test identity, followed by verification/sign-in, existing
profile linking, private workspace and actual AI tutor acceptance. The concrete sequence,
proposed budgets, stop rules and unresolved gates are in [ACCEPTANCE.md](ACCEPTANCE.md).

The optional 62-row existing-D1 harness run is DEFERRED. Do not obtain new D1 credentials,
change egress or build more test infrastructure for it. Retain the harness as optional evidence;
it is not a prerequisite for practical launch acceptance. Fetched main remains `c98c0fe`;
no application changes are needed for this documentation update or the existing UI routes.

Reuse the 173-test application baseline, 181 passing PR tests, 16 local harness scenarios and
owner-completed Stage 2 checks. No regression rerun is justified without changed code or a
new failure. Documentation links/scope/diff checks are sufficient for this update.

Authorized now: acceptance preparation and updates to the draft PR. No merge, deploy,
production activation, real email, live test-record writes, AI inference, staff correction,
credential/settings change or automatic cleanup. Record the exact identity/mailbox privately
with the owner before execution; do not paste personal tokens/passwords into chat/source.

Minimal proposed scope: one registration/verification email and one D1 account, its own
existing Academy token link, one private draft/file, three private AI questions and one staff
correction. Keep portal=false; return email=false as soon as delivery is accounted for.
Use a verified existing access restriction for all email-producing routes during the approved
window. No such containment is established yet; the app has no recipient allowlist. An email
flag toggle alone is not a contained test. Any required containment/settings/deployment action
needs separate explicit approval; preparation does not grant it.

Stage 2 owner evidence remains: Cloudflare c98c0fe, published Zapier v3, confirmed production
bindings, agentic management off, webhook secret updated, both flags false. Signing-key
rotation was declined; risk remains OPEN, not implied acceptance for sending or public launch.
Hosted retry/cache behavior, actual delivery, live privacy and actual application AI remain
gates. D1 registration plus legacy linking must not be reported as canonical portal enrolment.

[HANDOVER.md](HANDOVER.md) preserves history; [workflow-registry.csv](../workflow-registry.csv)
remains the sole workflow inventory. The earlier remote-harness credential/retention work is
retained for reference only, with no execution scheduled or approved.
