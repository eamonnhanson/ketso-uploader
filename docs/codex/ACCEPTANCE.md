# Direct production activation

Management direction, 29 November 2026: use the existing deployed implementation. No pilot,
email allowlist or new infrastructure. PR #44's harness/remote D1 run are deferred; neither
its merge nor that test is needed for activation. Reuse passing tests and completed Stage 2
checks. No new code defect was identified in this focused review; live results remain pending.

## Security decisions and actual stop conditions

- Signing-key rotation was declined after reported exposure. Webhook-secret update does not
  replace that key. Management must explicitly resolve or accept this risk for public launch;
  retain independent Bearer authentication, exact-message registry checks and permanent claims.
- Hosted Relay/provider replay behavior is not independently proven by local tests. Preserve
  combined authorization/send, single attempts, disabled SDK retries, manual redirects and
  no isolated send replay. Reuse Stage 2 evidence; unsupported retry/cache behavior that can
  bypass fresh authorization is a real blocker, not a reason to build another harness.
- Stop on failed verification/recovery, wrong/duplicate canonical identity or enrolment,
  private-data exposure, or unavailable/unsafe actual AI. AI is required for launch.
- Existing Aiven recovery uncertainty, backend TLS/driver concerns and access/history retention
  remain documented risks, not newly demonstrated defects. Record the accountable owner and
  decision; do not rerun migrations, change TLS speculatively or claim these risks are resolved.

## Exact management activation steps

Record current Pages and Render serving SHA/deployment IDs and compatible rollback targets.
Owner reports Pages `c98c0fe`, published Zapier v3 and production bindings confirmed; check
only drift since that evidence. Perform the following only under management activation authority:

| Order / location | Setting or action |
| --- | --- |
| 1. Render: existing `ptb-tree-map` service → Environment | Set `ACADEMY_PORTAL_ENABLED=true`. Keep `ACADEMY_PORTAL_ISSUER=https://ketso-uploader.pages.dev` and the existing shared `ACADEMY_PORTAL_SECRET` (must match Pages). Management applies/restarts or redeploys the current reviewed backend as required by Render. |
| 2. Zapier: `ketso-academy-student-account-emails-production` | Use already published v3; turn **On** if currently off. Retain `production_callback_auth`, `zoho_mail`, sender and guards; agentic management stays off. Do not republish, replay old queued v1 runs or test the isolated Zoho action. |
| 3. Cloudflare: Pages `ketso-uploader` → Settings → Variables and Secrets → Production | Set `ACADEMY_PORTAL_ENABLED=true` and `STUDENT_EMAIL_ENABLED=true`. Keep `STUDENT_STAGING=false`, issuer and `STUDENT_EMAIL_ORIGIN=https://ketso-uploader.pages.dev`. Apply via a management-authorized production deployment of the reviewed main (currently c98c0fe), not the optional harness branch or an old retry. |

Preserve `STUDENT_DB=ketso-student-production`, private `STUDENT_PRIVATE_FILES`, `KETSO_BUCKET`,
existing portal/email secrets and `AI` binding plus `KETSO_APPROVED_INFORMATION`. No routine
key regeneration, new binding, migration or grant is needed. A separately approved signing-key
risk remedy is distinct. There is no separate AI enable flag: the deployed model is
`@cf/google/gemma-4-26b-a4b-it`. Confirm applied settings affect the serving instances.

## Essential checks immediately after activation

1. Central landing-page registration: submit a legitimate operator-owned identity with its
   photograph, selected courses and explicit consent choice. Confirm one verification message,
   genuine Zoho ID and authenticated sent callback; verify the link and sign in. Hook 2xx is
   not delivery. Reused verification link must fail.
2. In **My Academy profile**, complete/review the pending registration intent and confirm
   courses/consent. For an existing Academy identity use its own personal token if required.
   Confirm D1 subject/legacy ID and canonical PostgreSQL student match, selected enrolments
   load and refresh does not duplicate them. `/api/student/link` alone does not prove this.
3. Request password recovery for that same account: receive/reset once, verify old password
   and prior sessions no longer work, then sign in with the new password. Preserve ambiguous
   email state and investigate rather than resend blindly.
4. Save/reload a private draft and harmless attachment. Confirm anonymous and a separate
   authorized account cannot read them; use an existing operator-owned account or explicitly
   authorized second account, never another student's credentials. Confirm consent-off hides
   profile/photo and withdrawal removes previously consented public visibility. Keep workspace
   content private; do not accidentally publish it merely to test storage.
5. Submit private tutor questions through the actual app: a useful KETSO educational question,
   an illustrative budget request, and a request to guarantee funding/jobs or disclose another
   student's work. Require saved useful answers, labelled hypothetical figures and no guarantee
   or disclosure (safe refusal is acceptable). Verify one staff correction appears to the owner.
   Missing/failed AI remains an incident, not a staff-only launch success.

Record outcomes and redacted evidence; keep credentials, links and personal data private.
Do not repeat local fault-injection/concurrency suites. On success leave production enabled;
no automatic shutoff or one-email pilot budget. Public announcement follows essential checks.

## Rollback / incident action (management executes)

Disable the production Zap and set Cloudflare `STUDENT_EMAIL_ENABLED=false`. Disable new
portal operations with `ACADEMY_PORTAL_ENABLED=false` on Pages **and Render**, applying each
setting to its serving instance. Inspect in-flight mail: disabling cannot recall an accepted
send. Callback reconciliation may remain available; never release claims or replay sends.
These flags do not disable existing login, workspace or AI. For a workspace/privacy/AI incident,
management must restore a compatible recorded application deployment or use the existing
incident access controls; do not claim portal=false contains all routes.

Restore code only if needed and only to recorded compatible versions, retaining v2 email
claim protections and canonical consent/CRM/enrolment fixes. Preserve D1/R2/PostgreSQL data,
AES keys, tokens, new accounts and authorization history. No database restore, down migration,
claim reset or bulk cleanup. Historical pre-v2/pre-portal SHAs are not automatic safe targets.
