# Current task — Student Portal privacy hardening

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
