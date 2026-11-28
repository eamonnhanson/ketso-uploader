# Current task

Prepare the [controlled email security acceptance procedure](EMAIL_SECURITY_ACCEPTANCE.md),
run applicable local tests and open a documentation-only draft PR. Hosted execution is not
part of this request. Read AGENTS.md and all docs/codex Markdown before continuation.

Starting main: `c866d1451a336bdf7476c144d2d2054619b8123c`, fetched for this task;
includes merged documentation PR #42. Application security baseline remains #40/#41
at `485248f4d658fff4d0d6f32e691b56f4053911ec`. No fresh provider deployment or runtime
flag inspection is claimed for the #42 merge. Prior deployment evidence is in
[HANDOVER.md](HANDOVER.md); the sole workflow inventory is [workflow-registry.csv](../workflow-registry.csv).

Authorized now: prepare docs, run synthetic local tests, commit/push this documentation
branch and open a draft PR. No merge, deploy, activation, workflow publication, hosted
execution, real mail, production SQL, secret/settings/connection changes or permission changes.
Keep both flags false and production Zap disabled; this is a boundary, not fresh runtime evidence.

The procedure separates local checks, future preflight, future disabled-gate probes and
separately authorized valid-envelope/replay tests. Email false stops before signature/claim
validation; a disabled-gate 503 cannot close the HMAC/D1/hosted-send gates. The fixed production
workflow is not a ready-made staging harness. All hosted stages remain NOT RUN.

Fresh local validation on this main baseline: `npm test` with Node v24.19.0 passed
173 tests, zero failures/skips. SDK transport/durable fixtures and local SQLite only;
the optional official MemoryClient test, browser scripts and hosted checks were not run.
Markdown links, documentation-only scope and `git diff --check` also passed. [ACCEPTANCE.md](ACCEPTANCE.md) retains
all launch gates; preparing this procedure does not mark them passed. Existing registry entries
remain unchanged because local procedure preparation changes no workflow release state.
