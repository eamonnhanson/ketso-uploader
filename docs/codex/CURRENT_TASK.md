# Current task

Management directs direct production launch using existing implementation, not a temporary
pilot. No allowlist, pilot mode or new test infrastructure. PR #44's optional harness and
62-row remote D1 run are deferred and are not launch prerequisites. Main is `c98c0fe`;
the existing runtime already contains the portal, email authorization and workspace code.

Prepare exact management activation settings, essential live checks and rollback in the
existing [ACCEPTANCE.md](ACCEPTANCE.md). Do not merge/deploy PR #44 to activate production.
Authorized here: documentation/registry updates on the existing draft PR. No independent
activation, deployment, live email, account writes, AI calls or secret changes.

Reuse 173 passing application tests, 181 passing PR tests, 16 local harness scenarios and
completed Stage 2 operator evidence. No relevant code changes: do not repeat tests. No new
launch-blocking code defect identified in this focused route/configuration review; this is
not proof of live delivery, canonical linking, privacy or AI readiness.

Owner evidence: Cloudflare c98c0fe; published Zapier v3; production bindings confirmed;
agentic management off; webhook secret updated; both application flags false. Publication
does not establish Zap activation. Production signing-key rotation declined: exposure risk
remains unresolved; decline is not explicit acceptance of that risk for public launch.
Do not rotate without instruction or conflate webhook and signing keys.

Shortest route: management resolves/accepts remaining security risk, records current rollback
references, enables Render portal support, enables published email workflow, then enables
Cloudflare production portal/email flags and applies them to the reviewed main code. Perform
normal central registration/verification, password recovery, canonical profile completion,
private workspace/account isolation and actual AI checks. Stay enabled on success; disable
on a real failure. This is direct production activation, not a bounded pilot window.

The existing [workflow registry](../workflow-registry.csv) remains authoritative. Missing
remote-harness credentials, an allowlist and additional fault simulations are not blockers.
Completed migrations/grants must not be repeated; preserve records and permanent claims.
