# Current task

Implement Academy registration and portal UX fixes in one review PR, from fetched uploader
main `c98c0fe9c8c4a2e95dd5febbd4830a07b73bddf0`. Current user authorization includes runtime
edits, focused local regressions and a feature-branch PR; it supersedes the earlier
documentation-only task. No merge, deployment, activation, real email or remote database writes.

Photos are optional; omission preserves the canonical portrait. Verified sessions link unique
normalized-email matches without exposing or copying tokens. Existing verification emails are
already single-use identity proof; no second authorization is needed for an unambiguous match.
Conflicting/duplicate records fail closed for staff resolution, never a token-entry workaround.
Courses, submissions, points and existing publication records are not rewritten. Profile loading
is automatic after sign-in; saved registration choices still require explicit confirmation.

The five portal sections use compact responsive navigation and shared theme variables, retaining
the approved logo. Donor text uses a darker orange for contrast on cream; accents/buttons use
`#B65C16`. No pilot, allowlist or additional remote test harness is introduced.

## Backend dependency and evidence

The canonical service is a separate repository. To keep one PR, its source and focused tests
are included in [backend-academy-profile.patch](../backend-academy-profile.patch), against
`eamonnhanson/ptb-tree-map` main `5036df80bd90db0d3e57a340473a3cc3afe41736`.
This patch must be reviewed/applied to that service before releasing the uploader changes.
It adds verified-email linking through the existing transactional registration function and
reads existing PostgreSQL onboarding portrait URLs; no SQL migration is added or repeated.
A merge of this uploader PR alone does not install the backend patch. Keep the PR draft until
that coordinated release dependency is resolved. No release is authorized by this task.

Local evidence (2026-11-29): uploader `npm test` passed 174 tests; backend focused
`node --test test/academyPortal.test.js` passed both tests using disposable PGlite. The extended
offline Chromium check covers 320/390/768/1024/1440px, all five themes/routes, photo-free
registration, automatic linking, saved consent and identity conflicts. Screenshots stay in
ignored `artifacts/portal-review/`. No live student or provider acceptance is claimed.

The sole workflow inventory remains [workflow-registry.csv](../workflow-registry.csv).
Existing launch gates and owner-declined signing-key rotation remain unresolved; see
[ACCEPTANCE.md](ACCEPTANCE.md) and [EMAIL_SECURITY_ACCEPTANCE.md](EMAIL_SECURITY_ACCEPTANCE.md).
