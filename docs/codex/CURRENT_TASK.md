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
