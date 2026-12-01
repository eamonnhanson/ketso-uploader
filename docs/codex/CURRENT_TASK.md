# Current task — Phase 4: secure Academy submissions and personal progress

Owner requests implementation of phase 4. Read AGENTS.md, docs/codex/ACADEMY_CONTENT_INTEGRATION.md, existing acceptance/security docs and workflow registry. Use latest main of both eamonnhanson/ketso-uploader and eamonnhanson/ptb-tree-map. Backend PR #72 merged 0c990a0, uploader #49 merged 4746b68; owner reports integrated lessons working. Preserve live settings and all existing flows. Open separate draft PRs for backend and uploader; no merge/deploy.

## Scope and invariants
Online Agroforestry first. Existing Render course registry is sole content authority; PostgreSQL canonical student identity/enrolments/review/points; D1 verified account session and private R2 files. Eight required lesson keys/order unchanged, legacy keys and historical points untouched. Welcome and Composting not assessed. No duplicate progress ledger or new content registry. Show per-lesson actual approved/pending/rejected status and approved required-key intersection, preserve existing aggregate fields, never count video views/quiz opens. Unknown quiz/assignment instructions remain unknown.

## Secure submission
From selected assessed lesson, signed-in linked student can submit practical evidence (file/photo where supported) and typed reflection without finding or entering tokens. Use verified D1 session, server-resolved canonical identity, signed Render bridge, server-side enrolment and lesson validation and ownership checks. Reuse existing canonical review/points lifecycle, do not trust browser identity/course/points/visibility fields, do not call insecure legacy upload/save routes as authorization. Inspect current storage/review/gallery/console code before choosing smallest safe implementation. Store private files in private R2, serve only through authorized access (including authorized reviewers); no public bucket or public URL for private work. Default private, explicit optional consent for publication, enforce server-side visibility including galleries, reviewer access, attachments and withdrawal; do not imply public copies can be recalled. No raw request body, tokens or student content in logs. Ensure authenticated reviewer can see, assess and award points through existing process, independent of public visibility. Preserve existing legacy workflows without widening access. If safe reviewer integration requires changes in another repo, identify dependency and stop that part rather than implement insecure workaround.

Use idempotent submission and existing point-event semantics; retry cannot duplicate review or points. Handle partial failure/orphan files safely, enforce file size/type and ownership, clear UI errors, no cross-account access. Do not silently change existing review/point rules. If schema change required, provide narrowly scoped additive migration with rationale, grants, safe rollout/rollback and deployment ordering; do not execute remote SQL. Do not create speculative infrastructure. Keep private workspace and AI tutor separate and unchanged. Preserve all five navigation sections and other courses. Show useful sign-in/linking guidance without manual token requirement. Mobile-friendly, low bandwidth, straightforward controls.

## Validation and delivery
Focused local tests using existing infrastructure: verified account and enrolment, two-account denial including private file retrieval and reviewer authorization, public visibility opt-in/withdrawal, idempotency and no duplicate points, approved/pending/rejected status and required intersection, legacy compatibility, mobile flow. Test denied requests cannot write. Report exact changes, actual evidence vs unresolved live checks, migration/deployment dependencies, any unavoidable limitations. No production student data access, live writes, AI/email calls, settings/secrets changes, migrations execution, merge or deployment. No broad harness or unnecessary test repetition. Update sole workflow registry if actual workflow changes. Existing legacy authorization and signing-key risks remain open unless specifically fixed and proven. Do not claim full security from local tests.

## Phase 4 implementation result — 30 November 2026

Implemented on `task/academy-secure-submissions` in both repositories. Backend draft
[PR #73](https://github.com/eamonnhanson/ptb-tree-map/pull/73), commit
`aaf0e01a9597c54601a476ade0535aae36b5b55b`, starts from fetched main
`0c990a0d909e0e4e31944d7f45506e17ef67be40`. Uploader task commit `7c06a0e` includes
main `4746b68`; runtime work stays on this task branch in a separate draft PR.
Owner's report of working phase-2/3 lessons is distinct from this undeployed candidate.

Implemented changes:
- Backend `api/academySubmissions.js`, signed `api/academyPortal.js` operations and
  `server.js`: server-derived canonical identity/enrolment/required lesson checks, private
  idempotent review receipt, actual per-lesson history and required-key intersection. No
  existing aggregate fields, lesson keys, historical reviews or point totals are rewritten.
- Existing Netlify admin proxy and review console: authenticated private evidence download,
  escaped reflection display, approval/rejection/hide under the canonical review lifecycle.
  Secure rows award one point for approval regardless of visibility; existing legacy
  public-only point behavior stays unchanged. Exact retry retains one review/event identity.
- Public gallery filtering and private-file authorization enforce consent plus approval.
  Legacy unauthenticated receipt/submit endpoints cannot access secure rows. Student
  withdrawal blocks subsequent public reads without deleting earned points or claiming
  that downloaded copies can be recalled.
- Uploader `functions/_shared/academy-submissions.js`, student router and portal bridge:
  verified session, same-origin writes, owned private file metadata, reverse HMAC reviewer
  file service and public downloads reauthorized by Render. No public bucket or new secret.
- `shared/academy-submissions.js`, content adapter, online page and scoped CSS: private
  reflection/file forms for assessed lessons only; optional explicit publication consent;
  progress/history, sign-in/linking guidance and withdrawal. On uncertain response, retain
  entries and retry the same UUID/file. No browser identity/course/points are trusted.
  No changes to private writing/AI, other courses or the five navigation destinations.

Local evidence:
- Backend focused tests: 69 passed (secure submission, portal, course, reviewer proxy/UI,
  admin gallery). Full `npm test`: 316 passed, five optional remote PostgreSQL integration
  tests skipped with their integration URL variables unset to prevent remote writes.
- Uploader: 75 passed across `academy-submissions`, `student-workspace`, `portal`,
  `staging-safeguards` and `academy-content` test files.
- Existing `scripts/check-portal.cjs --academy-submissions`, with
  `ACADEMY_CONTENT_FIXTURE=/tmp/academy-content-fixture.json` generated from backend
  `publicAcademyCourses()`: Chromium passed at 320/390/768/1024/1440px. All network
  intercepted. Covered private defaults, signed-out guidance, one file/receipt after a
  simulated committed-but-lost response and retry, pending/approved history, withdrawal,
  keyboard lesson opening, old/offline API and no horizontal overflow/browser errors.
- `git diff --check` passed in both repositories. No live student records, hosted writes,
  production SQL, AI/email calls, settings, secrets, migration execution, merge or deployment.

Deployment dependency and limits:
- Review backend [migration/rollout notes](https://github.com/eamonnhanson/ptb-tree-map/blob/task/academy-secure-submissions/docs/academy-secure-submissions.md).
  Additive PostgreSQL 030 adds five nullable columns/two unique indexes on the existing
  review table. No new ledger, D1 migration, resources or production settings. Verify actual
  constraints/defaults/RLS and runtime grants before approving execution; fixtures do not
  prove live schema. Do not repeat completed migrations.
- After separate approval: migration and any narrowly missing grants → backend Render and
  existing Netlify console/proxy → uploader. Reviewer downloads need both deployed sides.
  Once secure records exist, retain privacy filters/gateways/legacy-route guards on rollback;
  returning to the old unguarded backend could expose metadata. Retain all records/files.
- File support is one JPG/PNG/PDF/TXT up to 2 MiB. Uploaded-but-unsubmitted evidence is
  retained privately within the existing 100-file account quota. Metadata-write failure
  attempts cleanup; uncertain outcome never deletes possibly referenced evidence. Orphan
  cleanup requires separate reconciliation/authorization; no scheduler or deletion added.
- Unsaved reflection is not stored across page reload: copy it before reloading after an
  error and inspect history before starting new work. Publication includes name/email as
  explicitly stated on the unchecked consent control. Existing profile consent is separate.
- Hosted schema/grants, truly concurrent multi-connection requests, actual R2/Netlify reviewer
  downloads, retention and controlled two-account/public-withdrawal acceptance remain open.
  The owner-declined signing-key rotation and legacy authorization risks remain unresolved.
  Local tests do not establish full production security. Workflow registry updated in place.
