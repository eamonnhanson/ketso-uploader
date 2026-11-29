# Release handover

## Direct-launch direction — 29 November 2026

Management rejects the temporary pilot and further test infrastructure. This supersedes the
one-email/containment/automatic-shutoff proposal below. No allowlist will be implemented.
Use [ACCEPTANCE.md](ACCEPTANCE.md) for concise production settings, essential checks and
rollback. The optional PR #44 harness and remote D1 test remain deferred; no merge is needed
for the already deployed feature. No code changes or passing-test reruns in this update.

Canonical portal registration/profile completion and recovery are now explicit launch checks;
legacy token linking alone is insufficient. Actual account isolation and actual AI remain
essential. Owner-declined signing-key rotation remains unresolved, with a distinct management
public-launch risk decision required. No activation/deploy/email authority was exercised here.

## Practical launch priority — 29 November 2026

Owner directs practical acceptance over further infrastructure. The optional 62-row remote
D1 test is deferred; its missing credentials/network access are no longer the immediate task.
Reuse existing 181 passing tests/16 local scenarios and Stage 2 operator evidence. No tests
were repeated and no runtime code was changed for this planning update.

[ACCEPTANCE.md](ACCEPTANCE.md) now provides the one-identity sequence: normal registration
request is the one-email end-to-end test, verification/login completes registration, then
legacy profile linking, private draft/file checks, three actual AI questions and one staff
correction. Portal remains false; email returns false after delivery is accounted for.
No step has been executed or approved merely by preparing it. Existing app has no recipient
allowlist; verified access containment remains required before a live window. Canonical
Academy registration/enrolment and consent acceptance are separate from legacy linking.

Signing-key rotation remains declined and unresolved. Do not infer risk acceptance for
activation, skip privacy checks or claim hosted retry behavior from a successful email.
Keep all prior deployment/operator observations below as historical evidence.

## Existing-D1 execution preparation — 29 November 2026

PR #44 remains draft, unmerged, with runtime implementation at `70417b4`. Presence-only
checks found no runner/standard Cloudflare credentials or environment secret/identity bindings;
api.cloudflare.com is excluded by the enforced network policy. No remote request was made.
Live UUID, token authority and binding isolation remain unverified; reuse the existing tested
code guards without treating them as remote evidence. See the runbook's
[operator sequence and retention scope](EMAIL_STAGE4_HARNESS.md#execution-readiness--29-november-2026).
The proposal is one 62-row synthetic run, retained until a separately reviewed cleanup decision;
evidence custodian and review date must be recorded before approving writes. No runtime changes
or regression reruns were needed for this preparation. Production signing-key risk stays open.

## Owner-confirmed Stage 2 update — 28 November 2026

The owner reports Stage 2 operator checks complete: Cloudflare at `c98c0fe`, Zapier v3
published, production bindings confirmed, agentic management off and webhook secret updated.
Both `ACADEMY_PORTAL_ENABLED` and `STUDENT_EMAIL_ENABLED` remain false. These are owner
attestations, not a fresh remote inspection by this implementation task. Publication alone
is not proof that the Zap is enabled or that any email was sent; current Zap activation state
was not separately specified. Earlier “draft only” notes below are historical.

The owner declined signing-key rotation. **Unresolved risk:** the previously chat-exposed
signing key remains potentially compromised; webhook-secret update does not establish HMAC
key replacement. Bearer authentication and registry claims remain independent controls, not
proof the signing key is safe. Do not rotate it against the owner's decision or mark this
risk resolved. Production activation remains unauthorized. Fresh synthetic harness keys
are independent, so local work does not reuse that key or require production configuration.

Current work: [isolated Stage 4 harness](EMAIL_STAGE4_HARNESS.md), implemented locally with
an optional existing-staging-D1 adapter. No remote harness run, deploy, email or secret
change was performed. Hosted Relay/retry behavior and full Stage 4 acceptance remain distinct
from Stage 2's owner-confirmed completion. Exact deployed IDs/source hash/runtime versions
should be attached to future operator evidence rather than inferred from this report.

## Evidence baseline

Evidence reviewed for application main `485248f4d658fff4d0d6f32e691b56f4053911ec`.
Deployment events below occurred on 28 November 2026. These notes are evidence history;
[the workflow registry](../workflow-registry.csv) owns current workflow release states.

| Evidence | Result and provenance |
| --- | --- |
| PR #38 | GitHub freshly confirms merged at `981aadce3a3901eefb424ec5d086b8802f78f5d7`. |
| PR #40 | GitHub freshly confirms merged at `7b7211d744177a4182aceb2f04a018eacb3034e4`; exact-SHA Cloudflare check completed/success, deployment `dd0da6ca-e2c3-4223-9d17-d682a78fb4e6`. |
| PR #41 | GitHub freshly confirms merged at baseline SHA; [Cloudflare check](https://github.com/eamonnhanson/ketso-uploader/runs/141043834217) completed/success; deployment `594245d0-bb72-4c87-83df-cd902f2d68a4`, 17:36:54 Europe/Amsterdam. |
| Local regression | `npm test` on baseline: 173 passed; zero failures/skips. SQLite and mocked external services. Optional official durable MemoryClient test was not enabled; hosted runtime and browser scripts were not rerun. |
| Live read-only probe | GET production `/api/student/portal/capabilities` blocked before reaching Cloudflare: proxy CONNECT 403, curl HTTP 000. No application status or runtime flags inferred. |
| Production flags/Zap | Prior owner reports: portal/email false, production Zap disabled, Next Gen Draft 2.1 revision 3 open. Not freshly inspected by this audit. |

## Reconciliation of PR #39

[PR #39](https://github.com/eamonnhanson/ketso-uploader/pull/39) at
`73f1b0b0a508cfbe2288e1145e49b2a46bb0f691` proposed two documentation updates.
This replacement incorporates its historical deployment observations without reverting the
newer email-security registry entry. It must not be merged separately as an outdated follow-up.

Historical evidence from #39 (not independently rechecked against providers in this audit):

- Portal #38 deployed as `e453e674-d193-4872-ab8c-4bc7331e33d7`; Cloudflare check
  141002771577 reported success for `981aadce3a3901eefb424ec5d086b8802f78f5d7`.
- Before #38, management verified Pages rollback deployment
  `05313109-3a29-4052-8254-6f98d84dca9a` at `87edd041942fe83838ed78ea7b79f3fae0304833`.
  This is a historical rollback reference, not an approved rollback for email v2.
- Backend documentation PR #70 merged as `5036df80bd90db0d3e57a340473a3cc3afe41736`;
  #39's description records Render live deployment `dep-dc5dur59el5s73che210`.
  Main's older runbook records #69 at `a3ef1e34070778dd5f11989615c92e0763a4ded4`.
  Neither record is a fresh assertion of the currently serving backend SHA.
- PostgreSQL 027/028/029, D1 003 and narrow grants were owner-confirmed complete.
  Do not repeat them. Aiven restore recoverability remains unverified.

## Continuation

PR #42 is now merged in fetched main `c866d1451a336bdf7476c144d2d2054619b8123c`.
The evidence above belongs to the earlier audit, not a new provider inspection. Current work
prepares [controlled email acceptance](EMAIL_SECURITY_ACCEPTANCE.md); see
[CURRENT_TASK.md](CURRENT_TASK.md) for scope. Before any separately authorized release,
refresh main and actual provider deployment/rollback references, then use
[ACCEPTANCE.md](ACCEPTANCE.md). Do not infer current settings from source or old screenshots.

Email v2 adds HMAC plus bearer authorization and a permanent D1 claim. Authorization and
Zoho send share one durable step; this is at-most-one application authorization, not an
exactly-once provider guarantee. Hosted SDK 0.108.0 rejects action idempotencyKey, so accepted
source omits it. See [authorization](../student-email-authorization.md) and
[workflow contract](../zapier/README.md). PR #41 only updates the source artifact's Catch Hook
metadata handling; deploying Pages does not publish that source to Zapier.

Never clear authorized attempts or resend uncertain delivery. Reconcile callbacks only from
real provider evidence under appropriate authorization. Do not restore unsigned dispatch
while email is enabled or rotate the AES key blindly. A signing key reportedly shared in chat
needs replacement before activation; no key is recorded or rotated by this task.
