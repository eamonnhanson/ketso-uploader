# Current task

## Active section awareness in Academy and workspace

Implement a focused UX improvement on this task branch, based on latest main. User authorizes frontend runtime edits, focused local tests and a draft PR only. This supersedes the earlier task scope and stale disabled-state instructions in AGENTS.md: preserve actual deployed settings; do not change flags, credentials, workflows, data, or production state. Do not merge or deploy.

### Requirements

- Make the selected main Academy tab immediately recognizable with a solid theme-colored fill, high-contrast text, and clear selected styling beyond color alone. Inactive tabs remain subdued.
- Apply matching heading colors and subtle matching backgrounds/borders to the selected content area.
- Retain the five existing Academy themes: forest green, earth brown, warm orange, teal, charcoal green.
- Apply the same principle to all five workspace sub-tabs: Motivation letter, Last year's report, Funding proposal, Business case development, A question to KETSO. Give each a distinct harmonious accent and matching content-panel tint and heading. Exact sub-tab colors are a design choice delegated to implementation.
- Use shared CSS variables and existing navigation patterns; keep responsive layout, readable contrast, keyboard focus and appropriate current/selected semantics. Keep KETSO branding. No horizontal overflow.
- Preserve existing registration, profile linking, student data, drafts, privacy, AI and legacy workflows. No backend or schema changes.
- Check active states and matching content on desktop/mobile with focused local checks; reuse existing passing evidence rather than building new test infrastructure.
- Open one draft PR against main with changed files, palette and test evidence. No merge or deployment. Update the existing registry only if workflow metadata actually changes.

## Handover context

Backend #71 and uploader #45 are merged (043b84fa667b00b432ccfccd735bf60cf339a310 and d9e4daadac7ef8a9dbb72ed801d0a278fe71c073). User screenshots show revised homepage, existing linked profile and retained draft in production. Registration email and sign-in were successful earlier. Automatic linking for a previously unlinked account, actual AI response, password recovery and account isolation remain unverified. Do not claim these passed. Private feedback on writing is a separate potential feature, not part of this visual task. Preserve existing unresolved email-security risks and refer to ACCEPTANCE.md and EMAIL_SECURITY_ACCEPTANCE.md. No changes to the registry are needed merely to record a visual task.


## Implementation and local evidence — 29 November 2026

Implemented on `task/active-section-ux` from task commit `cdc5af9`, based on fetched main
`d9e4daadac7ef8a9dbb72ed801d0a278fe71c073`. Academy tabs use their existing five theme
colors as solid selected fills, white text, an underline and a visible “Current” marker;
inactive tabs stay neutral. The selected page has a matching subtle background and border.

Workspace accents: Motivation `#386344` (leaf green), Report `#805329` (earth brown),
Proposal `#9B4D21` (terracotta), Business `#3D5D7A` (slate blue), Question `#705477` (plum).
Shared CSS variables connect each active button to its writing-panel tint, heading and actions.
Existing `aria-current` navigation buttons retain native Enter/Space activation and gain
`aria-controls`; the writing section is labelled by its heading. No ARIA tab-widget behavior
or new persistence mechanism was introduced. The accent changes only when the existing editor
successfully changes areas after saving.

Fresh local checks:
- `node scripts/check-portal.cjs --active-sections`: passed at 320/390/768/1024/1440px;
  all five Academy sections and five workspace areas, selected labels/fills, white-text AA
  contrast, matching headings/borders/tints, keyboard focus/activation, no horizontal overflow,
  draft retention on switching and unchanged selection when saving fails. External traffic
  is blocked; all account/draft responses use synthetic fixtures. Existing broader registration,
  crop and login-lockout checks are skipped in this focused mode.
- `node --test test/portal.test.cjs`: 3 passed; navigation registry, registration markup and
  legacy token/programme redirects. Existing broader backend/email evidence was not repeated.
- `git diff --check`: passed. Desktop donor and mobile business-area screenshots inspected;
  generated screenshots remain ignored under `artifacts/portal-review/`.

Changed runtime files: `shared/portal.css`, `shared/portal-nav.js`,
`shared/student-workspace.js`, `student-account/index.html`. Extended the existing browser
check rather than adding test infrastructure. No backend, schema, production settings or
workflow metadata changed, so the existing workflow registry needs no update. Hosted acceptance
and security risks listed above remain unresolved. Draft PR only; no merge or deployment.
