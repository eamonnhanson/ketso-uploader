# Repository working instructions

Read `docs/codex/CURRENT_TASK.md`, `docs/codex/HANDOVER.md` and
`docs/codex/ACCEPTANCE.md` before release work. Read the relevant workflow runbook.

- `docs/workflow-registry.csv` is the sole workflow inventory and release-state registry.
  Update existing workflow IDs; do not introduce another registry. Codex documents hold
  task scope, handover and acceptance evidence, not a parallel workflow inventory.
- Start from fetched main and distinguish the application SHA from documentation PR heads.
  A merged PR or successful build is not evidence of activation or live acceptance.
- Record source, exact SHA, deployment ID and evidence limits. Distinguish fresh tool
  verification, historical records, owner attestations and checks not performed.
- Current priority is direct production launch preparation using existing implementation;
  see docs/codex/CURRENT_TASK.md. The optional remote D1 harness run is deferred;
  reuse passing tests. Do not implement a pilot, email allowlist or further test infrastructure.
  Do not merge, deploy, activate, publish a Zap, send email, change secrets/settings,
  run production SQL or alter permissions. Obtain explicit authorization for later actions.
  Main auto-deploys: a documentation merge can deploy too. Preserve Preview restrictions;
  do not dispatch builds or push to main/student-staging as part of this task.
- Keep portal/email disabled; do not change production Zap activation state. Do not treat this instruction
  as proof of runtime flags. Never put credentials, signed envelopes or student data in docs.
- Do not rerun completed migrations/grants. Preserve D1/R2 data, AES encryption keys,
  permanent email authorization claims and corrected enrolment/consent protections.
- For documentation-only work validate links, CSV structure, evidence and diff scope.
  Runtime changes require appropriate regression checks; local fixtures do not prove hosted
  Zapier/Zoho or live D1 behavior. Never trigger live sends as a regression test.
