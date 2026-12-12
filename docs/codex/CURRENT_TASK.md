# Current task: compact student workspace and explained progress

## Owner-approved implementation, 12 December 2026

The owner approved the proposed redesign after reviewing the live account identity fix:
- My profile: small clickable photo, canonical name, actual login email and student number;
  Settings opens only the supported name/photo/public-profile consent fields, with Save changes
  and Cancel. Email and student number remain visible and read-only.
- My courses: cards from actual enrolments and the existing shared course registry.
- Progress: separate per-course required lesson completion and recorded points, with private
  click-to-open explanations, including historical/non-required and zero-point approvals.
- My work: Donors and investors groups the existing motivation/report/proposal drafts;
  Business case development opens the existing business draft. Help / Ask my tutor opens the
  existing question draft. Editors open on selection; only the selected activity's submitted
  history is shown, collapsed initially. Existing keys, text, files, answers and consent stay intact.

This authorization supersedes historical documentation-only/no-new-UX instructions. It covers
implementation, focused local verification and draft PR preparation in both repositories.
Previous release approval named PR #53; these new runtime changes are prepared for review,
with Render first and Pages second after release approval. Do not disable existing live services,
run migrations, modify settings/secrets, query production students or trigger AI/email sends.

## Baseline and release dependency

Uploader baseline: fetched main `4a3063a2f5d9a6af578f3120191b2b828051fdb8`, merged PR #53.
Its prior authorized release succeeded on Cloudflare deployment
`c2bef1f1-c1de-4686-9700-6a4315be9dc8`, with production assets and the account summary checked
in the preceding task. Those observations are carried forward, not repeated live tests.
Backend baseline: fetched main `6ee4cdc608702d2637ca6f00b7c38808af45049d`.

Backend companion extends the existing signed private profile read with `progress_version: 2`.
Each progress entry retains `course_key`, `approved_lessons` and `points`, and adds
`required_count`, `approved_required`, `lessons` and `point_entries`. Totals and explanations
come from the same owner-scoped review rows. Only the canonical registry defines required
lessons; unknown historical courses have no fabricated completion denominator. Existing point
awards are not recalculated, migrated or changed. Newly added details omit contact information,
reflection text, file keys and tokens. Public projections stay unchanged.

Deploy the backend companion before the uploader to enable full explanations. With the old
backend, the UI retains available approved-item and point totals and explicitly says detailed
progress is unavailable. It never presents those old aggregate counts as course completion.
No database migration, new service or permission change is required by this implementation.

## Navigation, safety and compatibility

The shared navigation entry becomes My workspace; there is still one registry and five main
destinations. `/student-account/#work=donors`, `#work=business`, `#work=question` and the existing
writing keys open the matching workspace after sign-in. These links carry no identity/token.
The donor course links to the same stored writing tools rather than creating duplicate work.
My courses preserves existing personal links where the modern course page is informational.

PR #53 session-generation guards, verified account email and canonical student identity remain.
Leaving an editor waits for its dirty draft to save; save failure keeps the student in that
editor with their text. Same-account recovery opens the original unsaved activity, while another
account starts clean. Publication choices stay explicit and individual work remains separate
from public-profile consent. AI guidance and human staff replies remain separately labelled.

## Sales and points follow-up

Historical context reports Roots of Home/ambassador work on 6 December on
`feature/roots-of-home-ambassadors`, described at that time as not deployed/NO-GO. The named
branch and `docs/sql/027_ambassador_fundraising.sql` are not retrievable in the currently
accessible backend repository. Current main's migration 027 is the Academy portal migration.
The inspected main source has sales/allocation monitoring and Academy review points as separate
flows. No versioned sales-to-student-points bridge was found. This does not establish that no
external or unmerged earlier implementation exists. Recover its commit or saved source before
implementing an earning formula or attribution. The later WhatsApp decision against individual
referral codes is not approval for a portal reward rule. No sales balance or reward promise is
invented in this UI, and no new workflow registry is created.

## Validation and delivery

Backend companion: [PR #79](https://github.com/eamonnhanson/ptb-tree-map/pull/79),
head `c1aa2d0f2490f330e5013961ae7b077ce7e0f8e2`; reviewed remote tree matches the local
validated backend tree. Its GitHub test and GitGuardian checks passed.

91 distinct focused local uploader tests passed, zero failures:
- `node --test test/student-workspace.test.cjs`: 54 authenticated API and workspace regressions.
- `node --test test/portal.test.cjs test/donor-investor-course.test.cjs`: 6 registry/course checks.
- `node --test test/student-identity.test.cjs`: 31 UI state tests executing the actual scripts.

The UI coverage includes settings Save/Cancel/conflict, invalid or pending photo decoding,
per-course breakdown and older-backend fallback, area-separated drafts/history, deep links,
account replacement/expiry and stale responses. Independent review identified two races that
were fixed and regressed: disabled profile/completion controls after account replacement, and
new text entered while a navigation save is in flight. Leaving the task stays blocked while
that latest text is unsaved. Same-account unsaved recovery opens the original activity.

The existing browser scripts now exercise the revised controls and disclosures. JavaScript
syntax, HTML nesting/unique IDs, diff and CSV checks passed. Chromium is unavailable, so
those scripts were NOT executed and responsive layout is not recorded as browser-verified.
No installer retry, production test, AI/email request or real student-data access occurred.
Backend has 19 additional focused tests, including synthetic PostgreSQL and signed local HTTP.

Existing remote privacy acceptance gaps remain distinct: account-B direct-file denial and
PostgreSQL lesson/reviewer withdrawal acceptance have not been completed by this UI work.
No repeat of submission 550 or production data writes belongs to this task.

---

# Previous task: visible signed-in student identity

## Owner request and scope, 12 December 2026

The owner reported confusing two existing sessions because the private workspace did not
show its login email or canonical student number and its account name appeared below the
Academy profile. Implement a compact identity summary above the profile, preserving the
existing account, enrolment and publication systems. This is the current implementation
authorization and supersedes the older documentation-only and no-new-UX task restrictions
below. Existing production portal/email activation must remain unchanged.

Use the verified session account name and login email from authenticated `/api/student/me`.
Label the canonical Academy profile name separately because it may differ. Display the
existing PostgreSQL student number from the signed private profile, with the session's
linked `legacy_student_id` as a fallback. Never present the D1 account UUID or an
access-granting enrolment/upload token as a student number. Keep login email out of all
public projections. Place the existing sign-out action next to the identity with clear
account-switch wording.

Pending registration, an unlinked profile and temporary upstream failure must have distinct
states. Clear old identity/profile/photo-editor data on session loss or replacement; reject
late responses belonging to the former account. Retain unsaved writing in memory only for
reauthentication to the same account, preserving its original revision; never carry it to
a different account. Do not add a new identity system, migration, setting or token display.

## Release baseline and evidence boundaries

Implementation starts from uploader `df11cf34b9e968643bbdfcd57e643b9d4797764c`, the merged
privacy PR #51. Backend remains `6ee4cdc608702d2637ca6f00b7c38808af45049d`, which includes
privacy commit `0e0e7e185f0b6d56ca09824902e448a2307c2da7`. Deployment and controlled workspace
publication/withdrawal evidence from the earlier authorized work is carried forward below from
[documentation PR #52](https://github.com/eamonnhanson/ketso-uploader/pull/52), which this candidate
supersedes without deploying that documentation separately. This change
requires only an uploader release; it does not depend on a new Render deployment.

The owner's second browser screenshot shows a different Academy profile, but is not a
completed cross-account direct-file denial check. That hosted check and the distinct
PostgreSQL lesson/reviewer acceptance remain open. No repeat of submission 550, email/AI
calls, production database changes or broad test suites belongs to this correction.

## Candidate validation and delivery

The authenticated API regression passed 54 local tests, including two distinct verified
fixture sessions and public email omission. Browser identity scenarios were added to the
existing script (`node scripts/check-student-workspace.cjs --account-identity`), covering
four widths, profile states and account switching. Browser execution is blocked in this
environment: Chromium is absent and its standard installer returned a network-policy 403.
Do not record a browser pass or screenshots. JavaScript syntax and diff checks pass.

`node --test test/student-identity.test.cjs` passed 15 additional focused tests executing
the actual workspace and profile scripts with local DOM/fetch fixtures. They cover verified
identity fields, pending/unlinked/unavailable states, 401 clearing, late account/profile
responses, private same-account draft recovery, rejected-save-queue sign-out, and clearing
loaded or pending photo edits before another account saves. Together with the API file,
69 distinct local tests passed. These state tests do not establish browser layout or hosted
cross-account isolation. No production requests were made for this correction.

Keep this correction on its feature branch for review. The previous explicit release
approval covered PR #51. Merging this new runtime change into main auto-deploys Pages and
requires the owner's release approval. No backend changes, migrations, secrets, flags,
public consent changes or additional production tests are required for this UI correction.

---

# Previous task: Student Portal privacy release verification

## Current release state: 12 December 2026

The owner authorized completing uploader PR #51 after backend PR #77 was verified
live. The merge and production release are complete. Earlier candidate-only and
no-release statements below describe historical scope and evidence.

- Backend: fresh Render inspection confirms `ptb-tree-map` deployment
  `dep-dceimdmq1p3s73chq7tg` is live at
  `6ee4cdc608702d2637ca6f00b7c38808af45049d`. The
  [GitHub comparison](https://github.com/eamonnhanson/ptb-tree-map/compare/0e0e7e185f0b6d56ca09824902e448a2307c2da7...6ee4cdc608702d2637ca6f00b7c38808af45049d)
  confirms it includes privacy commit `0e0e7e185f0b6d56ca09824902e448a2307c2da7`
  from PR #77; the one subsequent commit changes only Operations Console files.
- Uploader: [PR #51](https://github.com/eamonnhanson/ketso-uploader/pull/51)
  merged as `df11cf34b9e968643bbdfcd57e643b9d4797764c`.
  [The exact-SHA Cloudflare check](https://github.com/eamonnhanson/ketso-uploader/runs/150748887144)
  completed successfully for deployment `aa83791c-7ffd-4eff-b3e3-b9e95f063ee0`.
- Fresh production probes at `2026-12-12T18:34:13.596034Z` confirmed anonymous
  student-name search returns 410 with the new sign-in guidance, account and
  lesson-file routes return 401 without a session, and reviewer file-service GET
  returns 405. These responses use `Cache-Control: no-store`. The student-account
  page returns 200 with no-store. The 405 only confirms the method gate.
- The production `/shared/academy-submissions.js` asset returns 200 and has Git
  blob SHA `cdbcfe87baee6afbffb078d9e16c0381a54ada00`, matching the merged source.
  It includes the updated account-email publication disclosure. The changed
  runtime search response and matching asset confirm the production alias serves
  PR #51 changes.
- Existing 68 focused local uploader results were reused. No broad suite was
  repeated. These live probes did not access private student records, write
  production data, invoke email/AI, or reuse submission 550.

## Controlled workspace acceptance: 12 December 2026

After the owner supplied an authenticated synthetic test-account session, a
single isolated TXT fixture was added to an initially empty business draft.
The new synthetic entry was explicitly published and then withdrawn through
the normal UI. No historical question, motivation draft or lesson submission
550 was changed; no email or AI action was invoked.

- Private phase at `2026-12-12T18:45:56.253751Z`: the owner downloaded the fixture
  successfully and its SHA-256 matched the uploaded 183-byte source. Anonymous
  access to the same known file returned 401/no-store, and public workspace JSON
  contained no test entry or original filename.
- Published phase at `2026-12-12T18:47:08.761771Z`: the same anonymous file URL
  returned 200 with identical bytes and the neutral download name `attachment.txt`.
  Headers included no-store, nosniff and `Content-Security-Policy: sandbox`.
  Public workspace JSON contained exactly one synthetic entry, account name and
  the canonical profile ID; it exposed no account email, internal account UUID,
  original filename or storage key in the inspected response.
- Withdrawn phase at `2026-12-12T18:48:46.310676Z`: the saved anonymous file URL
  returned 401/no-store, public workspace submissions returned to zero, and the
  original filename/test marker were absent. The owner still downloaded matching
  bytes through the retained private submission.
- The business draft was restored to empty text, no attached file and unchecked
  publication consent; the UI confirmed it was saved. One private synthetic
  submitted snapshot and its file remain retained. They were not deleted.
- Refreshed profile progress was unchanged: Online Agroforestry 2 approved
  lessons/4 points; donor/investor course 1 approved lesson/0 points. This is a
  workspace sanity check, not proof of lesson-point behavior during withdrawal.

Remaining: denial for a second authenticated account, which still requires
another owner-approved synthetic session. The separate PostgreSQL lesson
publication/reviewer withdrawal route and its point-preservation behavior were
not exercised by this workspace check. Historical private lesson approval
evidence remains separate. Preserve data, settings and privacy guards; do not
repeat migrations, grants or submission 550.

## Historical implementation scope and evidence

Owner authorizes focused privacy improvements before broad promotion of Online Agroforestry. Read AGENTS.md, existing acceptance/security docs, ACADEMY_CONTENT_INTEGRATION.md, workflow registry and backend docs/academy-secure-submissions.md. Use latest main of eamonnhanson/ketso-uploader and eamonnhanson/ptb-tree-map. Existing production portal is active; stale disabled-state instructions do not authorize changing flags. Preserve the working education route. Uploader #50 merged 38347ad; backend #76 merged cf2f082 (deployment not independently confirmed here). Owner screenshots on 1 December confirmed private test submission 550, reviewer evidence download, successful private approval after #75, one awarded point and 1/8 approved required lessons. Do not retry or alter submission 550. One successful flow does not establish cross-account isolation or public withdrawal.

## 1. Remove email from public Academy publication
Trace actual public response paths in both repos: lesson galleries, public profile/student/course pages, public review/file routes, shared workspace publication and legacy Academy endpoints where relevant. Identify public versus owner/reviewer-only contracts. Remove student/uploader email, account identifiers/tokens, storage keys and unnecessary private metadata from public lesson publication payloads and rendered UI, preferably explicit allowlisted server projections rather than CSS hiding or client-only filtering. Preserve existing public profile identifiers needed for navigation and existing approved display names where consent allows. Do not remove operational email from PostgreSQL, CRM, account recovery, authorized reviewer records or private account views. Inspect public attachment metadata, filenames, URLs and logs for inadvertent disclosure. Do not attempt to automatically redact arbitrary student-authored text or file contents; explain that public content may contain voluntarily included personal data and add concise warning before optional publication. Do not introduce OCR or content scanning. Update publication consent wording so name (where applicable), reflection and attachment may be public, but account email is not part of publication. No retroactive consent expansion, bulk publishing, or data deletion. Retain all existing explicit consent choices; fail closed if unclear. Apply equivalent public minimization to Academy legacy outputs where safely compatible; if a legacy client depends on public email or insecure identity lookup, document exact dependency and fix narrowly without breaking authenticated or token-based legitimate legacy workflows. Do not expose private lesson rows through legacy routes.

## 2. Ownership and authorization
Audit actual current routes, not merely previous docs. Cover D1 verified session, server-derived canonical PostgreSQL identity, signed portal bridge, active/completed enrollment, file ownership, owner history/progress and download, workspace files/drafts/questions, public profile consent, reviewer authentication in the active apps/ops-console Netlify app and its server-only proxy. Test two distinct synthetic accounts with swapped review IDs, file IDs, course/identity inputs, absent/expired sessions, unlinked identities, direct endpoint requests and unauthorized reviewer/file-service requests. Include same-origin mutation checks and public vs private route behavior. Denied actions cannot read or mutate another account's records. Maintain reviewer access to private work only under existing authorized credentials. No new role system, no second registry, no new infrastructure. Fix concrete vulnerabilities in scope; document remaining legacy risks rather than widening access or silently changing unrelated public endpoints. Do not fetch production student data, credentials or private content. Known signing-key exposure/rotation is a separate owner-coordinated task; do not retrieve, print, rotate or change secrets in this PR. Do not claim isolation is secure against a compromised signing key.

## 3. Withdrawal and public access
Verify private-by-default; explicit optional consent plus reviewer approval required for public lesson display and file download. Owner withdrawal must prevent subsequent public gallery/profile detail and file access, including direct saved URL, without removing earned points or owner/reviewer access. Re-publication requires renewed consent and review as existing design. Audit cache headers and relevant public queries; ensure access fails closed on upstream error and no public R2 copy. Previously downloaded or third-party cached copies cannot be recalled. Keep publication consent for workspace/profile distinct; do not silently change existing consent semantics. Where public workspace/profile withdrawal is relevant, verify existing behavior and fix concrete leaks within scope. Preserve private AI questions/drafts and staff correction.

## Constraints and delivery
Keep existing eight assessed keys/order, supplementary Composting, student identities, historic reviews and point events intact; no schema change unless a concrete defect cannot otherwise be fixed (propose separately, no execution). No new UX features beyond concise privacy wording. Registry-first; update existing workflow-registry entry only if actual workflow changes. Focused local regression tests with synthetic accounts and existing fixtures/mocks; exercise public API field allowlist, direct download authorization, withdrawal/consent/approval, private reviewer, account isolation and unchanged legacy behavior. Do not build new test harness, repeat broad unrelated suites, call live AI/email, query production database, modify settings, grants, secrets, flags, website, merge or deploy. Open separate draft PRs in affected repositories, backend branch from latest main; document exact deployment dependencies and smallest remaining hosted acceptance using approved synthetic accounts only after separate authorization. If no backend or frontend change is needed, explain with concrete evidence instead of unnecessary code. Clearly separate proven local results, owner-observed live results and remaining unverified behavior. Report actual public routes inspected, fixes, tests and unresolved risks, including signing-key rotation and legacy auth. Never claim full privacy/security from local tests.

## Implementation evidence — 3 December 2026

Implemented locally on `task/academy-privacy-hardening` in both repositories. Uploader main
base `38347adfa6561cbf191a812ba9b3f0f31becfb26`; backend main base
`cf2f08271bbc235f65d2e9fd023a60dbc5bdcf53`. The owner task commit is retained on this branch.
No current deployment verification, production reads/writes, settings change, email, AI call,
migration, merge or deployment. Submission 550 was not accessed or retried.

- Backend public gallery uses a field allowlist, omits email/filename/internal reviewer metadata,
  removes email search, and rechecks consent/approval with no-store. Legacy Academy gallery/profile
  reads now require recorded consent; null/false consent fails closed. Public legacy profiles omit
  contact details, private feedback and point-event metadata. Existing points remain intact.
- Anonymous legacy name search formerly returned email and used a browser comparison as identity
  proof (`app.js` selection/upload checks). Backend now requires existing reviewer authentication;
  uploader proxy returns 410 with sign-in/personal-link guidance. Token-based lookup and verified
  portal linking remain unchanged. No operational emails were deleted from databases or accounts.
- Public lesson and workspace downloads use neutral filenames. Public workspace JSON omits account
  UUID and original filenames; canonical public profile IDs remain usable. Empty public work no
  longer reveals an account name. File publication/staff lookups bind file and submission ownership.
  Private owner/reviewer access remains; consent text excludes account email and warns about personal
  information within text/files. No OCR, content scanning, consent rewrite or new infrastructure.
- Inspected signed portal public/profile/lesson routes, legacy galleries/profile/token/search/review
  routes, public tutor questions, D1 workspace/files/drafts/visibility/staff routes, and the active
  `apps/ops-console` reviewer proxy. Detailed route contracts and limits are in the backend's existing
  `docs/academy-secure-submissions.md`, not a new workflow registry.

Validation: initial uploader command `node --test test/academy-submissions.test.cjs
test/student-workspace.test.cjs test/academy-content.test.cjs` passed 66. After adding focused cases,
`node --test test/academy-submissions.test.cjs test/student-workspace.test.cjs` passed 59;
68 distinct tests including the unchanged content tests. Backend: 48 distinct focused tests, including
10 secure-submission cases and 7 Ops/token cases; exact files in backend documentation. Synthetic
SQLite/R2/PGlite and mocked external calls only. Checks cover missing/expired sessions, swapped IDs,
unlinked identity, enrollment, no cross-account read/write, same-origin mutations, public field
allowlist, private reviewer/service denial, consent/approval/withdrawal and unchanged earned points.
Existing passing unrelated suites and optional remote D1 harness were not repeated. Local checks
are not proof of hosted isolation, live constraints/grants or safety under a compromised signing key.

Operator dependency: deploy reviewed backend first, then uploader, only after separate authorization.
Old anonymous name search will fail closed between deployments; personal links/portal continue.
Both changes need deployment for full public metadata/filename hardening. No schema/grants/settings
or Ops Console release needed. On rollback retain public projections, consent guards, search
restriction and private file gateways; never restore pre-secure backend readers.

Remaining: owner-declined signing-key rotation; legacy unauthenticated receipt/upload paths and
query-string admin-key support; pre-existing public R2/portrait URLs and downloaded/cached copies
cannot be recalled here. Voluntarily included personal data/file metadata is not scanned. Public
workspace/profile and lesson consent are separate. After separate approval, use two synthetic
accounts for one private submission/review, cross-account denial, publication/review then withdrawal
(saved URL denied, points and owner/reviewer access retained), plus profile/workspace withdrawal.
Confirm serving SHAs/cache behavior. Do not reuse 550 or invoke live AI/email for these checks.
