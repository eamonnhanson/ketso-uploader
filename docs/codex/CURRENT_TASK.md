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

The canonical service is a separate repository. [Backend PR #71](https://github.com/eamonnhanson/ptb-tree-map/pull/71)
applies the original [backend-academy-profile.patch](../backend-academy-profile.patch) to
`eamonnhanson/ptb-tree-map` main `5036df80bd90db0d3e57a340473a3cc3afe41736`, and supersedes
that patch with rollout compatibility fixes. Review/release #71 rather than applying the
historical patch verbatim. Legacy uploader registration remains token-checked; signed verified
linking is opt-in. This branch now sends `photo_url_supported: true` when requesting public
photos, so the backend can retain storage-key-only responses for the deployed uploader.
A focused local regression confirms that capability and the no-store canonical URL redirect.
The backend's 16 focused regressions passed using synthetic fixtures/PGlite.

After separate release approval, release backend #71 first, then uploader #45. No SQL migration
is added or repeated. A merge of this uploader PR alone does not install the backend changes.
No merge or release is authorized by this task; both PRs remain draft.

Local evidence (2026-11-29): uploader `npm test` passed 174 tests; backend focused
`node --test test/academyPortal.test.js` passed both tests using disposable PGlite. The extended
offline Chromium check covers 320/390/768/1024/1440px, all five themes/routes, photo-free
registration, automatic linking, saved consent and identity conflicts. Screenshots stay in
ignored `artifacts/portal-review/`. No live student or provider acceptance is claimed.

The sole workflow inventory remains [workflow-registry.csv](../workflow-registry.csv).
Existing launch gates and owner-declined signing-key rotation remain unresolved; see
[ACCEPTANCE.md](ACCEPTANCE.md) and [EMAIL_SECURITY_ACCEPTANCE.md](EMAIL_SECURITY_ACCEPTANCE.md).
