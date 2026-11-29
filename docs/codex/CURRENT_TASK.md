# Current task

## Simplify question submission UX

User requests clear action hierarchy and much less visible instructional text in the private workspace. Work on this branch from latest main. Frontend changes and focused local tests only; open a draft PR. Preserve production settings, no merge/deploy, live AI calls, emails or remote data writes. Prior documentation-only/disabled-state instructions are stale; do not change actual production state.

- In A question to KETSO, make Send question the prominent primary action immediately below the question editor/optional attachment control. Save draft is a secondary, clearly distinct action; explain briefly that it saves without sending. Keep existing autosave and submission behavior.
- Remove the large Submit heading and walls of text. Put lengthy explanations in accessible native expandable More information sections. Use plain English, short labels and existing purple theme. Move download/print and lengthy attachment/ODT explanations to secondary tools/details as appropriate, retaining functionality.
- Keep essential disclosures visible before sending: question is private by default, text is processed by AI when enabled, attachments are not processed by AI, avoid sensitive information. Explain AI may be wrong and no promise of funding/employment/investment, staff correction/response limitations in details.
- Retain explicit unchecked optional public consent next to primary submission controls. Concise visible wording must make clear the question, attachments and AI/staff replies become public if selected; warn that public copies cannot be recalled (show at least on selecting public, before submission). Do not hide consent or make it mandatory. Preserve server checks and existing privacy semantics. For other writing areas, preserve existing public-only submission behavior; do not imply private submission or AI feedback exists there. Apply concise secondary disclosure patterns where safe.
- Retain all five workspace color themes, accessible contrast, responsive layout and keyboard semantics. Avoid changes to backend, schema, registry unless truly necessary. No unrelated feature additions.
- Focused local checks: primary/secondary actions perform correct existing operations, private question submission works without consent, public choice is explicit, details expandable, drafts preserved, no overflow on desktop/mobile. Use existing mocked browser checks; no new infrastructure.
- Report changes and open draft PR, no merge/deploy.

## Handover

PR #46 merged at 1d04ed860077a5919d68bf63a71ad7ec0c520090; owner screenshot shows active purple tab and matching panel in production. Backend #71 and uploader #45 previously merged. Registration email/sign-in and existing linked profile/draft persistence observed. Actual AI response still not tested; automatic linking of previously unlinked account, password recovery and account isolation remain unverified. Private writing feedback is separate potential functionality, not authorized here. Prior signing-key risk remains unresolved. See existing ACCEPTANCE.md and EMAIL_SECURITY_ACCEPTANCE.md. Keep workflow-registry.csv sole inventory.

## Implementation and local evidence — 29 November 2026

Implemented from task commit `ca54719`, based on main `1d04ed860077a5919d68bf63a71ad7ec0c520090`.
“Send question” is the solid purple primary action beside an outlined “Save draft”, following
the editor/attachment and essential disclosure/consent controls. Saving is explicitly described
as private and not sending. Optional removal, download and print actions are secondary.
The large Submit section is removed; native More information and Download and print details
hold longer explanations/tools. Success and error feedback appears beside the writing controls.

Private-by-default, conditional AI processing of text only, and avoidance of sensitive
information stay visible. Optional unchecked consent explicitly includes question, attachments
and AI/staff replies. Selecting it displays the irreversible-public-copies warning before the
send button. Other writing areas retain public-only submission, with concise wording and
unchecked consent. Existing autosave, revision/submission requests, themes and backend checks
are unchanged. No AI-writing-feedback feature was added.

Fresh local validation: `node scripts/check-student-workspace.cjs --question-ux` passed at
320/390/768/1440px using intercepted synthetic fixtures only. It verifies autosave, save without
sending, private/public question request fields, the conditional copies warning, retained drafts,
keyboard-expandable details, ODT/print and no overflow. All four other areas reject unchecked
publication and submit publicly when explicitly checked. Mobile private and desktop public
question screenshots were inspected; artifacts stay ignored under `artifacts/portal-review/`.
`node --check` for the edited scripts and `git diff --check` passed. Existing unrelated acceptance
was not repeated; no hosted AI/email/account acceptance is claimed.

Changed runtime files: `student-account/index.html`, `shared/student-workspace.js`,
`shared/portal.css`. Extended the existing mocked browser check; no new infrastructure, backend,
schema or workflow metadata changes. Registry unchanged. Draft PR only; no merge, deploy,
production-setting changes, live AI, emails or remote data writes. Earlier security risks and
unverified launch checks remain unresolved.
