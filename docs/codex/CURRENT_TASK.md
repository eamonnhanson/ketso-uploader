# Current task

Reconcile PR #39 and the workflow registry with deployed main; create repository
instructions and durable handover/acceptance notes; submit a documentation-only PR.

Application baseline: `485248f4d658fff4d0d6f32e691b56f4053911ec` (PR #41), fetched and
checked against origin/main during this task. PRs #38, #40 and #41 are merged.
The user confirms #40/#41 deployed; exact-SHA Cloudflare checks independently report success.

This follow-up supersedes PR #39's older documentation proposal, preserving its portal
release evidence with provenance. Do not apply its old registry patch over the email v2 row.
The sole workflow registry remains [workflow-registry.csv](../workflow-registry.csv).

Authorized: local documentation edits/checks, branch push and documentation-only PR;
reconcile the superseded PR's status. Not authorized: merge, deployment, activation,
workflow publication, email sending, production data/configuration/permission changes.
Historical permissions in release runbooks do not authorize new actions.

See [HANDOVER.md](HANDOVER.md) for evidence and next steps and
[ACCEPTANCE.md](ACCEPTANCE.md) for the remaining gates. Application code is unchanged.
