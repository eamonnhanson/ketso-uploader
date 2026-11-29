# Current task — Academy content integration phases 2 and 3

Owner explicitly approves phases 2 and 3 on 29 November 2026. Read AGENTS.md and docs/codex/ACADEMY_CONTENT_INTEGRATION.md (phase 1 evidence, all ten source URLs, exact existing lesson keys and known embedded targets). This supersedes phase-1 documentation-only restriction, not phase-4 restrictions. Preserve report as historical evidence.

## Owner decisions
Composting is supplementary, not assessed; no new accepted lesson key, points or required count change. Welcome is introductory, not onboarding completion. Preserve all eight required keys including lesson_5_carbon_dioxide_increase, order, legacy keys and historical results. No aliases/remapping. Future lesson submissions/reflections default private, accessible only to authorized reviewers; publication optional with explicit consent. Phase 4 uploads/progress changes not authorized now. Do not route new portal submissions through insecure legacy writes or public R2. Preserve legacy workflows without expanding exposure.

## Complete video mapping
All source page URLs in phase-1 report remain exact. Owner supplied these additional video URLs:
- Child Protection: https://www.youtube.com/watch?v=Qgco_gvbWH4
- Climate Change: https://www.youtube.com/shorts/wRKVO4kCNkM
- Tree Planting: https://www.youtube.com/watch?v=0uiQlHZ3gjo
- Composting: https://youtu.be/8APyJO5-sMY?si=gUPu4f82sRT3K54w
- Soil Condition: https://youtu.be/E7zkhbzlCPk?si=POJyzSjeVss0gpCG
- Mulching: https://youtu.be/KfcUHsqeYb0
Existing mappings: Welcome lxRHuofuU0c, Tree Health TEkXGsmbGX8, CO2 wRKVO4kCNkM, Erosion H6DFbBXP55M; retain exact URLs from phase-1 report. Climate Change and Carbon Dioxide Increase intentionally have the same owner-supplied video ID; flag duplication for owner review, retain both distinct keys and mappings, no guessing substitute. All ten items have video targets, nine unique IDs; playback/embedding not independently verified. Known quiz targets Tree Health https://wayground.com/join?gc=32399345 and Erosion https://wayground.com/join?gc=11792841 (availability not verified). Other quiz/assignment/reflection details remain unknown where not evidenced. Do not invent them.

## Phase 2 — one content authority
Use latest main of eamonnhanson/ptb-tree-map; create feature branch and separate draft backend PR. Extend existing api/academyCourses.js and GET /api/academy-courses additively using existing titles/order/required keys. Explicit public content fields only, no student data/tokens; retain existing response contract and other courses. No new content database, migration, dependency or duplicate manually maintained content registry. Separate introductory and supplementary resources from assessed keys. Preserve exact source URLs, derive validated YouTube IDs for embedding. Validate HTTPS and allowed providers; explicit invalid-key behavior if adding detail lookup. Include only evidenced teaching instructions; unknown fields omitted or marked unavailable. No live calls or writes needed.

## Phase 3 — portal
On uploader task/academy-content-integration branch update draft PR #49, or create separate draft runtime PR from latest main if necessary to isolate changes; report exact dependency and branch. Render Online Agroforestry lesson list and clickable details from existing course API, including Welcome and supplementary Composting. Watch: text-first click-to-load YouTube player, no autoplay, external video and original Wix page fallback, support mobile and low bandwidth. Do: known quiz links and evidenced practical instructions only; for unknowns provide existing source lesson page, no fictional quiz or assessment. Upload/Reflect: show evidenced instructions if available but do not implement new submissions or route to insecure legacy write endpoint; clearly label integrated submission as not yet available. Existing legacy entry points remain unchanged. Do not imply views/quiz launches earn points or completion. Preserve current profile, AI tutor, all five navigation sections, other courses, token links and existing progress; no new scoring or authentication changes. API adapter or backward-compatible build-derived snapshot only if necessary, no second editorial registry. Handle old API schema/network errors gracefully and explain unavailable details; deploy backend first later. Keep accessible responsive layout and existing colors.

## Validation and deliverables
Focused local tests: all ten mappings and duplicate ID preserved; eight required keys/order and legacy compatibility; explicit supplementary/no points; safe content-only API; UI navigation and click-to-load/fallback, unavailable fields, old API/error handling, mobile layout, unchanged other courses. Existing test infrastructure only, no broad reruns unless required by regression. Update existing workflow registry only for actual workflow changes; no parallel registry. Report actual changed files, tests, dependencies and remaining blockers. No production SQL, student data, live AI, emails, settings changes, migrations, merge/deploy, website edits or new resources. Open draft PRs only. Preserve active production settings despite stale disabled-state notes and existing security/acceptance gaps.

## Implementation result — 29 November 2026

Phases 2 and 3 implemented locally; no release or phase-4 work performed.
The phase-1 report remains historical evidence. Its missing-video and pending Composting
classification notes are superseded by the owner decisions above, not silently rewritten.

- Backend draft [PR #72](https://github.com/eamonnhanson/ptb-tree-map/pull/72),
  branch `task/academy-content-registry`, commit `6dab3479afaaba787ba39521c63f8d9525855c09`,
  based on main `043b84fa667b00b432ccfccd735bf60cf339a310`: `api/academyCourses.js`
  holds additive teaching details, separate resources, validated URLs/YouTube IDs and an
  explicit public projection; `server.js` uses it on the existing course endpoint.
  Existing response fields, accepted keys, required order and other courses are unchanged.
- Uploader draft [PR #49](https://github.com/eamonnhanson/ketso-uploader/pull/49),
  branch `task/academy-content-integration`, main baseline
  `1132e1f9bdd12fd9cdb81c29157e150b41f866dd`: `shared/academy-content.js` reads the API,
  renders native keyboard-accessible lesson details and separate resources, and loads the
  YouTube privacy-enhanced player only on click. `shared/portal-course.js` integrates it only
  for Online Agroforestry; `academy/online/index.html` and scoped `shared/portal.css` present
  Watch / Do / Upload / Reflect. External video/source links remain available. Old API or
  network failure shows an outline and explains unavailable details. No submission controls.
- The backend remains the sole editorial content authority. The existing browser registry
  is used only for legacy workflows/network fallback; no new manually maintained copy.
  No automation workflow changed, so workflow-registry.csv remains unchanged.

Validation (local, no real services):
- Backend: 60 passing tests across `test/academyContent.test.js`, `test/academyCourses.test.js`,
  `test/ketsoAdminProxy.test.js`, `test/adminReviewFrontend.test.js`.
- Uploader: 14 passing tests across `test/academy-content.test.cjs`, `test/portal.test.cjs`,
  `test/donor-investor-course.test.cjs`.
- Extended existing `scripts/check-portal.cjs --academy-content`: Chromium at
  320/390/768/1024/1440px using a temporary JSON fixture generated from the actual backend
  `publicAcademyCourses()` response. All external traffic intercepted: ten resources/eight
  required lessons, keyboard opening, no early player, explicit player click, exact fallback
  link, old/offline response, no horizontal overflow, no writes and no browser errors passed.
  Run with `ACADEMY_CONTENT_FIXTURE=/path/to/generated-response.json`; fixture envelope is
  `{ "ok": true, "courses": publicAcademyCourses() }`. No student data or maintained snapshot.
- `git diff --check` passed in both repositories; unrelated suites not repeated.

Release dependency: after separate approval, backend #72 must deploy before uploader #49
for full details. The uploader safely tolerates the older backend; no new configuration,
permissions, migrations or resources are required. Existing CORS permits the production Pages
origin and immutable preview hosts; use an already permitted immutable preview URL for later
hosted acceptance, not a newly allowed branch origin. Neither PR is merged or deployed here.

Remaining limits: Climate Change/CO2 share the owner-supplied video for editorial review;
playback/embedding and quiz availability are not live-verified. Only Tree Health and Erosion
have evidenced quiz/practical/reflection details; other unknowns remain unavailable with source
fallback. No transcript is invented. Phase 4 authenticated private submission/progress work is
not implemented; legacy write/public-file risks remain and are not exposed through new controls.
Historical results, privacy choices, AI/workspace behavior and production settings are untouched.
Existing signing-key and hosted acceptance risks in ACCEPTANCE.md remain open.
