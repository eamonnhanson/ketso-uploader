# Academy content integration — phase 1 inventory and design

**Recommendation:** extend the existing Render code registry and public course endpoint first;
keep PostgreSQL authoritative for identities, enrolments, reviewed work and points. Do not add
a second content database or replace stable lesson keys. Keep CO2 required under its existing key;
inventory Composting separately, provisionally supplementary pending owner assessment approval.
Integrated submission needs an authenticated bridge, not just embedded legacy forms.

## Evidence and limits (29 November 2026)

Read-only inspection of fetched uploader main `1132e1f9bdd12fd9cdb81c29157e150b41f866dd`
and backend main `043b84fa667b00b432ccfccd735bf60cf339a310`; task starts at `b2ca903`.
Owner URL reconciliation uses task branch `a2cbaa9`; the code baselines above are unchanged.
Pinned source links below identify the inspected versions. No production SQL, credentials,
student records, inference, quiz submission or website changes were accessed/performed.
Repository declarations are **not verified live schema/data**. Owner screenshots reported in
CURRENT_TASK show registration/sign-in, linking, draft persistence and one private AI answer
after #48; these do not close broader isolation, recovery, linking or adversarial-AI gates.

Public web-reader evidence: [Academy][academy], [Forest Heroes][forest], [Tree Health][health]
and [Erosion Control][erosion] were readable (the Forest Heroes extract reports a cached crawl).
The owner has now supplied all ten exact page/video URLs in CURRENT_TASK; these establish
content mappings, not playback or assessment acceptance. Tree Health was readable again during
reconciliation; Erosion was inaccessible on retry, so its embedded links below retain the earlier
phase-1 observation. Six other Wix pages (Child Protection, Climate Change, Tree Planting,
Composting, Soil Condition, Mulching) returned “not accessible” in the web reader; direct requests
failed at the proxy tunnel with HTTP 403. This is an access limitation, not evidence of missing
pages. Earlier sitemap access also failed. Welcome/CO2 IDs are extracted from owner URLs;
playback was not tested. Earlier Tree Health video retrieval was throttled and Wayground returned
“Connecting…”. Linked targets below are not playback/quiz-validity acceptance.

## Existing authorities and duplication

| Datum | Inspected authority and duplication | Boundary / implication |
| --- | --- | --- |
| Course keys, accepted lesson keys/titles, required list | Backend [api/academyCourses.js][bc]; `server.js` GET `/api/academy-courses` serializes this object | Existing public read-only content registry is **repository code**, not a PostgreSQL lesson table. Three courses: online_tree_planting, arboriculture_1, donor_investor_funding. |
| Browser lesson menus | Uploader [shared/academy-courses.js][uc], plus literal options in [uploader/index.html][uploader] and [academy-onboarding/index.html][onboarding] | Duplicates backend names/order. Onboarding's old HTML keys are replaced by `renderCourseLessons` using the shared registry; don't mistake static fallback options for the current menu. |
| Portal destinations | [shared/portal-registry.js][nav] maps five sections/themes to course keys; [shared/portal-course.js][courseui] renders only lesson titles plus consenting profiles | Navigation owns presentation/routes, not curriculum identity. No Watch/Do content fields currently. |
| Editorial teaching content | Wix pages, external YouTube and Wayground | Existing narrative/video/quiz authority; duplicated lesson lists on both public directory pages. Import only confirmed, owner-approved material into the existing registry; then stop maintaining a second curriculum on Wix. |
| Canonical people/enrolments | PostgreSQL `academy_students`, `academy_course_enrollments`; [007][sql7], [022 donor][sql22], [029][sql29]; [027][sql27]/[028][sql28] link portal/CRM identities | Stable student ID, course_key, cohort and enrolment token. 029 preserves existing enrolment/status; do not rerun historical migrations. No lesson-content table found in inspected migrations/API. |
| Work, progress, points | `photo_uploads_review`: student/course/lesson keys, review status, points; [server.js][server] reads `academy_point_events`; [academyPortal.js][portal] signed profile query | Existing progress is derived, not a new content-progress table. The legacy profile counts required keys among visible approved uploads; portal currently counts all distinct approved lesson keys (including non-required keys) and sums review points. No new score calculation or automatic historical remapping. |
| Private portal writing | Uploader [001_student_workspace.sql][d1], [student route][studentapi], [student-content.js][content] | D1 account-owned drafts/files/submissions and private R2; five writing areas, no per-lesson association. Cannot relabel generic questions as assessed lesson reflections or award PostgreSQL points for them. |

[008][sql8] declares a separate PostgreSQL tutor-question workflow; [020][sql20] records
onboarding completion, not lesson completion. These are not content registries. Full live
schema, grant coverage and historical point-event rules remain unverified. The existing
[workflow registry](../workflow-registry.csv) stays the sole automation inventory; its older
release/disabled-state entries are historical evidence, not authority to change current settings.

## Online course map

Order below is the existing backend `requiredLessons` order, matching the shared browser list.
Titles are code labels; website labels differ as noted. Page/video mappings are owner-supplied;
Tree Health/Erosion embedded targets and assignments have earlier independent page evidence.
**U** means unknown/unverified, not absent.
“Legacy submission” means the common mechanism described below, not verified session authorization.

| Order / stable lesson_key | Title / existing lesson URL | Video provider / URL or ID | Quiz URL | Practical assignment | Reflection / upload / progress |
| --- | --- | --- | --- | --- | --- |
| 1 `lesson_1_child_protection` | Child Protection; [owner page][child] | U | U | U | Reflection prompts U; legacy submission, required key |
| 2 `lesson_2_climate_change` | Climate Change; website label “Who says Climate Change is real?”; [owner page][climate] | U | U | U | Prompts U; legacy submission, required key |
| 3 `lesson_3_tree_health` | Tree Health; [observed page][health] | YouTube `TEkXGsmbGX8`, https://www.youtube.com/watch?v=TEkXGsmbGX8 | https://wayground.com/join?gc=32399345 | Observe healthy/stressed tree; photo/video, or drawing/written observation if no nearby tree | Describe signs, condition, possible cause and first action. Page links generic uploader root; legacy submission, required key |
| 4 `lesson_4_tree_planting` | Tree Planting; [owner page][planting] | U | U | U | Prompts U; legacy submission, required key |
| 5 `lesson_5_carbon_dioxide_increase` | Carbon Dioxide Increase; [owner direct video][co2]; website numbers separate Composting as 5 | YouTube Shorts `wRKVO4kCNkM`; [exact URL][co2] | U; none supplied | U | Prompts U; retain required key and historical records |
| 6 `lesson_6_soil_condition` | Soil Condition; [owner page][soil] | U | U | U | Prompts U; legacy submission, required key |
| 7 `lesson_7_mulching` | Mulching; [owner page][mulching] | U | U | U | Prompts U; legacy submission, required key |
| 8 `lesson_8_erosion_control` | Erosion Control; [observed page][erosion] | YouTube `H6DFbBXP55M`, https://youtu.be/H6DFbBXP55M | https://wayground.com/join?gc=11792841 | Online practical exercise explicitly optional; observations/drawing/photo/short video accepted; avoid dangerous rain/gullies/roads | Explain erosion, soil risk and a locally useful protection method. Generic uploader root; required code key, although website describes score-growing participation |

The other two owner-supplied items are separate from the eight required keys:

| Item / proposed placement | Exact source | Video / quiz / assignment / reflection | Progress treatment |
| --- | --- | --- | --- |
| Welcome; introductory resource, no assigned lesson key | https://youtu.be/lxRHuofuU0c?si=2BZIaaohEJIjUwU6 | YouTube `lxRHuofuU0c`; quiz/assignment/reflection U, none supplied | Do not equate a video view with `onboarding` completion or require a portrait |
| Composting; provisionally supplementary, assessment decision pending | https://www.ketso.nl/general-1 | Wix page; embedded video, quiz, assignment and reflection U | No existing Composting key; no new accepted key, required-list entry or points rule in this phase |

This accounts for **all ten owner items: eight existing required lessons, Welcome and Composting**.
“Do we cause Carbon Dioxide Increase” in the website directory is associated with the owner’s CO2
item, not an additional lesson or a replacement for Composting. Proposed future mapping attaches
the CO2 URL to `lesson_5_carbon_dioxide_increase` and keeps Composting separate. Website display
position 5 does not authorize changing the code's required order. Supplementary is a conservative
proposal, **not owner-approved assessment policy**. Even adding an accepted non-required key can
change portal progress because its current query counts all approved keys; do not add one casually.

Other existing non-required keys/material:

- `onboarding`: before lessons in browser list; existing photo onboarding, not requiredLessons.
  No established equivalence to the Welcome video. Do not make a portrait compulsory.
- `tutor_question`, `evaluation`: after eight lessons; accepted, not required. No confirmed website
  lesson/video/quiz mappings. Questions retain separate privacy workflows.
- “Investors take, we build Sierra Leone” and “Landslide & Cotton Tree”: unnumbered directory
  items outside the ten owner mappings, no matching backend keys; supplementary candidates only.

### Remaining embedded-link gaps

- **Six Wix pages:** Child Protection, Climate Change, Tree Planting, Composting, Soil Condition
  and Mulching still need their actual video target/ID and quiz target extracted from a readable
  page or owner export; assignment/reflection text is also unknown. Page URLs are no longer missing.
- **Two Wix pages:** Tree Health and Erosion have observed video and quiz targets in the table.
  Quiz availability/durable join links and video playback remain unverified; no quizzes submitted.
- **Two direct videos:** Welcome and CO2 already have video URLs/IDs. No quiz or separate lesson
  page was supplied for either; absence of a supplied link does not prove there is no quiz.

The apparent discrepancy is real: both directory extracts number Composting as 5, whereas code
requires Carbon Dioxide Increase. Tree Health and Erosion pages also retain an unrelated top
heading “Lesson 5: Composting” and copy-derived slugs. A slug/H1 alone is not a reliable lesson ID.
Backend additionally accepts legacy keys `lesson_1_climate_change`, `lesson_2_tree_health`,
`lesson_3_tree_planting`, `lesson_4_co2_increase`; they are separate accepted keys, **not automatic
aliases** of the required keys. No historical rows or completion equivalence were inspected.

## Submission and privacy boundaries

Existing legacy flow: personal token → `/api/academy-student` lookup → lesson selection → file
or typed reflection converted to a `.txt` file → uploader `/upload` R2 storage → Render
`POST /api/save-photo-review` with student/course/lesson fields → review/points in
`photo_uploads_review`. The two observed Wix lessons link `https://ketso-uploader.pages.dev/`
without course/lesson context. The website's promise that AI checks reflections is not proven
by the private question AI feature; the legacy review handler has its own image/feedback logic.

**Security dependency:** inspected legacy [functions/upload.js][fileupload] has no verified-session check, and
[api/savePhotoReview.js][savereview] accepts browser-supplied identity fields, resolves student ID/email and logs
`req.body`. Its route is not wrapped in portal authentication. Initial token lookup is not
proof on the subsequent write. Do not expose this as a new authenticated portal submission API,
copy sensitive reflections to public R2 by default, or reuse its raw-body logging in a new bridge.
Existing legacy links must continue working, but hardening/new authenticated submission requires
separate implementation and review. No exploit, live write or private-data query was performed.

Public content API: explicit content-only fields; never enrolment/upload tokens, names, answers,
progress, signed envelopes or private URLs. Reuse verified D1 session → server-side canonical link
→ signed Render request for private progress/submissions. Derive identity on the server, validate
course enrolment/lesson and owned files, preserve consent and idempotency. Store assessed work
once in the existing canonical review path; do not duplicate it into D1 submission records.
Private reflection storage/access must be settled before integrating Submit/Reflect. The smallest
interim content release can link to the existing authorised course workflow, clearly labelled as
legacy, while leaving private draft/question behavior unchanged.

## Minimal design and implementation sequence (future authorization)

1. **Content decisions first:** recover the six inaccessible pages’ embedded targets/text from
   readable pages or an owner export, and approve Composting assessment classification separately.
   All ten source URLs are supplied; retain the CO2 key and current required order.
   Verify durable Wayground quiz links: observed join
   codes may expire; no quiz-score webhook/integration is established. Confirm rights to reuse text,
   transcripts and video links. Unknown content remains unpublished or explicitly unavailable.
2. **One content authority:** extend backend `api/academyCourses.js` with additive per-key lesson
   details (confirmed source URL, video provider/ID, quiz URL, assignment and reflection text).
   Reuse existing title/required-order fields instead of duplicating them. Keep old `lessons`
   strings, accepted legacy keys and course API fields compatible. Extend existing
   `GET /api/academy-courses` in `server.js`; reject invalid requested keys explicitly rather than
   silently applying the current default-course normalization to a new detail lookup.
   **No migration needed for this content phase.** Current SQL tables describe enrolments/work,
   not editorial content; using them as a second registry would add synchronization risk.
3. **Portal rendering:** extend uploader `shared/portal-course.js` and `academy/online/index.html`
   to render Watch / Do / Upload / Reflect from that API. `shared/academy-courses.js` should become
   an API adapter (or build-generated snapshot of the same authority), not another manually edited
   content source. Align legacy menus without changing accepted values; retain offline/error
   clarity and no made-up content on API failure. Keep other two courses unchanged initially.
4. **Authenticated progress and work:** extend signed backend `api/academyPortal.js` and uploader
   `functions/_shared/academy-portal.js` / `functions/api/student/[[path]].js` as needed. Return
   per-lesson approved keys and required intersection separately from total points; retain old
   aggregate fields for compatibility. Do not count video views/quiz openings as completion or
   reassign old keys/points. Reuse existing review ownership/approval lifecycle only after securing
   the write boundary above. Determine any missing receipt/idempotency/private-file schema from a
   later authorized schema-only check before proposing a narrowly scoped migration; none now.
5. **Website handoff:** later authorized Wix edits keep public discovery, course overview and
   entry links to `/academy/online/` plus contextual sign-in. Keep old lesson URLs available during
   transition; link them to the matching confirmed portal lesson. Keep videos/quizzes externally
   hosted. Do not silently replace legacy enrolment links or duplicate curriculum maintenance.

Mobile/low bandwidth: text-first steps, no autoplay or automatic video iframe load; show provider
and open-video link, optional click-to-load player, and owner-approved text summary/transcript
when available. Keep files optional where instructions allow; retain current upload limits and
saved progress on retry. Do not download/rehost videos or invent transcripts. Staff editing is
later: use reviewed repository edits initially; if a CMS becomes necessary, migrate editorial
fields together into PostgreSQL with authenticated staff publishing and make code/API consumers
of that single authority, rather than maintaining both.

Essential acceptance for implementation: source-to-key mapping and required-order preservation;
API public-field allowlist and backward compatibility; all confirmed links (including expired quiz
handling); keyboard/mobile/slow-network behavior; two-account ownership denial and no public
reflection leak; enrolment status preservation; idempotent submission with no duplicate points;
review approval reflected under the correct existing key; unchanged legacy links and private AI
question workflow. Reuse existing registry, portal, upload and privacy tests; no new harness.

## Owner decisions and phase-1 completion

The owner supplied all ten page/video URLs; the earlier URL request is resolved. The remaining
content gaps are the six pages’ embedded targets/text and unverified external video/quiz behavior,
not missing source mappings. Owner approval is still needed for Composting assessment status and
private-reflection policy before their implementation. Keep all existing keys (including legacy
CO2), required order, enrolments, reviewed work, points and privacy choices unchanged; do not
reinterpret historical Composting submissions as CO2 or vice versa. No live historical rows were
inspected. These gaps do not block completing the phase-1 inventory. This report is an evidence
snapshot, **not a new executable registry**; workflow-registry.csv remains unchanged.

Validation: pinned source paths/identifiers and documentation links checked; documentation-only
diff and `git diff --check`. No runtime tests repeated. No production changes, new resources,
migrations, email, AI calls, website edits, merge or deployment. Existing signing-key risk and
other acceptance gaps remain in [ACCEPTANCE.md](ACCEPTANCE.md) and
[EMAIL_SECURITY_ACCEPTANCE.md](EMAIL_SECURITY_ACCEPTANCE.md).

[academy]: https://www.ketso.nl/academy
[forest]: https://www.ketso.nl/copy-of-academy
[child]: https://www.ketso.nl/copy-of-lesson-5-composting-3
[climate]: https://www.ketso.nl/copy-of-lesson-5-composting-2
[planting]: https://www.ketso.nl/copy-of-lesson-5-composting
[co2]: https://youtube.com/shorts/wRKVO4kCNkM
[soil]: https://www.ketso.nl/copy-of-lesson-1-child-protection
[mulching]: https://www.ketso.nl/copy-of-lesson-1-child-protection-1
[health]: https://www.ketso.nl/copy-of-lesson-5-composting-1
[erosion]: https://www.ketso.nl/copy-of-lesson-1-child-protection-2
[bc]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/api/academyCourses.js
[uc]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/shared/academy-courses.js
[uploader]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/uploader/index.html
[onboarding]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/academy-onboarding/index.html
[nav]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/shared/portal-registry.js
[courseui]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/shared/portal-course.js
[server]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/server.js
[portal]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/api/academyPortal.js
[d1]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/docs/sql/001_student_workspace.sql
[studentapi]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/functions/api/student/%5B%5Bpath%5D%5D.js
[content]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/functions/_shared/student-content.js
[sql7]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/007_academy_courses.sql
[sql22]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/022_donor_investor_academy_course.sql
[sql29]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/029_academy_enrollment_concurrency.sql
[sql27]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/027_academy_portal.sql
[sql28]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/028_academy_portal_crm_bridge.sql
[sql8]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/008_academy_tutor_questions.sql
[sql20]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/docs/sql/020_academy_onboarding_completion.sql
[fileupload]: https://github.com/eamonnhanson/ketso-uploader/blob/1132e1f9bdd12fd9cdb81c29157e150b41f866dd/functions/upload.js
[savereview]: https://github.com/eamonnhanson/ptb-tree-map/blob/043b84fa667b00b432ccfccd735bf60cf339a310/api/savePhotoReview.js
