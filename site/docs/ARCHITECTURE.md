# Tangent — architecture & build spec

Working name **Tangent** (placeholder; the name lives in `src/config.ts` → `SITE_NAME`).
A free, Khan-Academy-style learning site for Ontario Grade 12 **Calculus & Vectors**
(internal course id `mcv4u`), in the order the class's own course Drive teaches it. The site
itself shows no course codes and no city names (see the site map below).

## Product principles

1. **No sign-up wall.** Like jensenmath.ca: open the site, click a lesson, watch, practice.
   All progress is saved in the browser automatically (localStorage).
2. **Optional, 10-second account.** Username + password. No email, no confirmation,
   no 2FA, no marketing. Creating an account just saves/syncs progress across devices.
3. **Khan-style depth where it matters:** courses → units → lessons; mastery levels per
   skill; My Progress dashboard; mistakes log; personalised review.
4. **Every recorded lesson = video + written notes + practice (~20 min). No lesson quizzes**
   (owner decision). The timed steps are the **unit test** (target 30 min) and **one course exam**
   (target 90 min, one sitting, no pause); coverage comes first, so a limit can run past its
   target (see "Sessions & assessments"). Unrecorded lessons stay "Video coming soon" with no
   content and never appear in a test.
   - Practice: instant feedback on every Check, all at once (owner, message 1): right or
     wrong, your answer beside the correct one, *why* it was wrong (misconception-specific
     when we can detect it), and the full worked solution, step by step, in the *same method
     as the video*. One Check per question, no second try; that Check is what counts.
   - Unit test / exam: timed, no feedback until handed in; then marks, Ontario level per
     category (and per part on the exam), each skill's level before → after, and a
     per-question review with explanations. **Coverage beats the clock:** every skill of every
     recorded lesson in scope appears at least once; the time limit is derived from the items'
     estimated times (see "Sessions & assessments").
5. **Personalised review:** generated from the learner's own mistakes — fresh numbers,
   same skill, targeted at the misconception they made. Different for every learner.
6. **Fast, clean, mobile-first.** Most students are on phones.

## Published view and site map

`src/content/index.ts` is the **published view** of the outline: only units with at least one
ready lesson, and only those lessons (the full plan stays in `src/content/mcv4u/course.ts`; import
it from there when you need the plan). Every page, `nextStep` and the assessments read the
published view. Lessons are numbered "unit.position" among the published lessons (`lessonNumber`
in `components/course/courseHelpers.ts`, for example 1.3). The only mention of anything unpublished
is the course's `comingSoon` line ("Coming soon: Vectors") on the home page, the Units page and
the footer (plus the strand labels in `UnitsOverview.tsx`, an open decision in `docs/HANDOFF.md`).

Addresses use slugs only (`lessonKey`, `unitKey`, `courseKey`, `skillKey` in `src/content/index.ts`).
`paths` in `courseHelpers.ts` (and `components/print/printPaths.ts` on top of it) builds every link;
`src/content/urlKeys.test.ts` checks that no link contains an internal id and that pages don't
hand-build route addresses. An old id-style link still opens its page, which moves it to the slug
address with the history entry replaced and the query and hash kept (`useSlugRedirect` in
`src/pages/slugRedirect.ts`; old ids in `?lessonId=` and `?skill=` become slugs too).

The site keeps the original rich design. The owner asked for a simpler site on Nov 5, rejected the
stripped-down redesign that followed ("too too simple"), and it was reverted. What he wants is clear
navigation (where am I, what's next), not less content. Confirm the scope of any big layout change
with him first. `docs/HANDOFF.md` section 3 is the authoritative page-by-page description, and
`docs/REDESIGN.md` (released Nov 30) describes how every page looks; this is the summary.

- **Header (desktop):** Tangent logo (home), **Units**, **My progress**, **Review**, the account
  menu ("Save progress" signed out) wherever accounts are on (`FEATURES.accounts`: the server
  build, and the static site with an API host, live since Nov 16), and a pill (Start learning /
  Continue). No header search, no theme toggle.
- **Mobile tab bar:** Home, Units, Review, Progress. Hidden on practice, test and exam pages
  (`FEATURES.focusModeRoutes`).
- **Footer:** logo, `ABOUT_LINE` and `REGION_LINE`; Learn (each unit, Review my mistakes, My
  progress); You ("Save progress across devices" wherever accounts are on, Settings, Privacy,
  "Report a mistake" on the server build, Contact us); "Coming soon: Vectors"; "© 2026 Tangent ·
  Free for every student." and a disclaimer.

| Page | Route | What is on it |
|---|---|---|
| Home | `/` | Over the 3D ring of lesson covers (`docs/REDESIGN.md` sections 5 and 6). Hero: headline, sub-copy, the review-due pill and the weekly streak. The buttons depend on the visitor: a brand-new visitor sees "Start learning" (opens the Unit 1 page); a visitor with an Up next step sees the Up next card plus "All units"; anyone else sees "All units" and "My progress". Below: the Units section (`UnitsOverview`), Browse (the covers), Keep going for returning visitors (the final exam cards), Tests and exam, How Tangent works, the owner's quote, and the account strip wherever accounts are on. |
| Units | `/units` | `UnitsOverview` with an h1: the Ontario curriculum note with strands A/B/C, each unit with its lesson count, "Coming soon: Vectors". |
| Unit | `/course/<course-slug>/<unit-slug>` | Breadcrumb "Units › Unit N"; the eyebrow "Unit N" and the h1, the unit's title; summary (published lessons only); the Up next card, or "Start with Lesson N.M" for a new visitor. One row per lesson that opens into its details (the Up next lesson starts open): number, title, Extension badge, summary, a Learn cell (video length, % watched), a Practice cell (question count, about 20 min, best %, Practice button) and its printables (Notes (blank), Notes (filled in), Worksheet, Solutions; each opens in a new tab). Then the unit test row, "Unit resources" (4 print packages), previous and next unit. No skills card or levels (removed Nov 28). |
| Lesson | `/course/<course-slug>/<unit-slug>/<lesson-slug>` (`?t=<sec>` starts the video there) | Breadcrumb; "Lesson N.M" eyebrow and Extension badge; h1; "What you'll learn" goals (caret powers raised); "Your progress". Video player (720p on the static site; callouts, captions, speed, PiP, keyboard shortcuts; an end card with Practice, the unit test or next lesson, Replay). Below it: the "Up next: Practice" bar, a review-your-mistakes card when the lesson has mistakes, tabs **Notes** and **Transcript** (the open one remembered per history entry, `src/pages/lessonHistory.ts`), previous / next lesson. Captions show from the first play to the end card, one cue at a time. |
| Practice | `/practice/<lesson-slug>` (an old `?skill=<key>` only feeds the anonymous counts) | No start screen: the page opens on question 1. Runner: Show a hint (before checking), Show me how, Check. Every Check shows the full feedback at once: a wrong answer shows your answer beside the correct one, why it is wrong, the worked solution step by step and a Rewatch link, then Next question; there is no second try. The one Check is what counts. The verdict stays in view after a Check, and from 640 px up the action row is sticky at the bottom. Then a bonus question (its answer saved apart from the set's) and an end card. Leaving a fully answered set finishes it. |
| Unit test | `/test/<unit-slug>` (`?mode=untimed` for an untimed version that changes no levels) | Intro: sections, marks, an answer rule true for every question the test can hold, calculator rule, best attempt. Timed; an attempt resumes after a reload and is handed in when time runs out. Results: marks, Ontario level per category, a per-question review; they come back only on a reload of the test page. |
| Practice exam | `/exam/<course-slug>` | "Calculus Final Exam": one part per unit, sectioned by category, one sitting. |
| Mastery challenge | `/challenge/*` | Removed (owner, Nov 28): redirects to `/`. |
| Review | `/review` (`?lessonId=<lesson-slug>`, `?focus=due`) | A personalised set: mistakes first, then skills due for spaced review, then the weakest skills. |
| My progress | `/progress` | Tabs Overview, Activity, Mistakes. |
| Settings | `/settings` | In order: Display (theme, reduce motion); Video (captions, speed, and video quality on the server build only); Progress (weekly streak); Your data (download, import, reset); Anonymous counts (wherever the counts are on); Account (wherever accounts are on). |
| Account | `/account` | Sign in or create an account; signed in, the account, Sign out and Delete account. Without accounts (a static build with no API host) it explains that progress saves in this browser. |
| Print pages (no app chrome) | `/print/notes/<lesson-slug>?v=blank\|filled`, `/worksheet/<lesson-slug>?seed=N[&v=solutions]`, `/print/unit/<unit-slug>?kind=notes\|notes-filled\|workbook\|workbook-solutions` | Printables. The worksheet seed is fixed per lesson, so a worksheet and its solutions always match; "New questions" picks a random seed. |
| Redirects | `/courses` and `/course/<course-slug>` → `/units`; `/search` and `/challenge/*` → `/`; `/quiz/<id>` → practice; an old id-style link (for example `/practice/mcv4u.u2.power-rule`) moves to its slug address. | |

Removed on purpose (ask the owner before bringing any back): the course and courses pages, the
search page and header search, the header theme toggle, lesson quizzes, the home "How it works"
section and its hero button (the redesign's "How Tangent works" is a new section the owner chose
on Nov 26), the hero checklist and "University prep" pill, the lesson summary, side cards, resources
box and Chapters / Corrections tabs, the "Practice a skill" sections, and (Nov 28, with the redesign)
the mastery challenge and every skill grid, square and level students saw. `docs/HANDOFF.md`
section 3 lists the reasons. Search engines are blocked (`noindex, nofollow` meta tag and
`robots.txt`).

## Stack

- Vite + React 19 + TypeScript (TS 7) + React Router 7 (data router, `src/App.tsx`).
- Tailwind CSS v4 (`@tailwindcss/vite`), tokens in `src/index.css` (`@theme`).
- KaTeX for rendering math; MathLive (`<math-field>`) for math input; a small in-house LaTeX
  parser/evaluator (`src/engine/latex/`, ~14 KB gzip) for turning student LaTeX into numbers. It
  replaced `@cortex-js/compute-engine`, which is now only used by the differential test.
- Server: Express 5 + `node:sqlite` (built into Node 25, no native build) in `server/`.
  Serves `/api/*`, `/media/*` (videos with HTTP range support) and, with `--prod`, the
  built SPA from `dist/` with history fallback.
- Tests: Vitest (`npm test`), files `*.test.ts` next to the code.

**Do not add npm dependencies.** Everything needed is installed. If you are truly blocked,
say so in your final report instead of installing.

## Running

- `npm run dev` → Vite on :5173 + API on :8787 (Vite proxies `/api` and `/media`).
- `npm run build` → typecheck + production bundle. `npm start` → serves everything on :8787.
- `npm test` → vitest.

## Directory ownership (historic: the first build's split)

**Historic, kept for the record.** This is how the first build (Nov 4) was split between parallel
builders. The lanes no longer exist: today each task names the files an agent may touch, and
`docs/HANDOFF.md` section 5 is the current code map. Some files in the table are gone
(`CoursesPage.tsx` and `CoursePage.tsx` were removed with the course pages).

| Area | Path(s) | Owner |
|---|---|---|
| Contracts (read-only for everyone) | `src/engine/types.ts`, `src/content/types.ts`, `src/lib/progress/types.ts` | lead |
| Course outline & content registry | `src/content/index.ts`, `src/content/mcv4u/course.ts` | lead (content phase later) |
| **A — Server** | `server/**` | A |
| **B1 — Engine** | `src/engine/**` (except `types.ts`), `src/content/mcv4u/skills/**` (demo skills only) | B1 |
| **B2 — Problem UI & sessions** | `src/components/math/**`, `src/components/problem/**`, `src/components/graph/**`, `src/pages/PracticePage.tsx`, `ReviewPage.tsx`, `WorksheetPage.tsx` (QuizPage was removed with lesson quizzes) | B2 |
| **C — Progress, account, dashboard** | `src/lib/progress/**` (except `types.ts`), `src/lib/api.ts`, `src/components/progress/**`, `src/components/account/**`, `src/pages/ProgressPage.tsx`, `AccountPage.tsx` | C |
| **D — Shell, design, course & lesson pages, video** | `src/components/layout/**`, `src/components/ui/**`, `src/components/video/**`, `src/components/course/**`, `src/pages/HomePage.tsx`, `CoursesPage.tsx`, `CoursePage.tsx`, `LessonPage.tsx`, `NotFoundPage.tsx`, `src/config.ts`, `src/main.tsx`, `src/index.css` (may extend, keep tokens), `index.html`, `public/**` | D |

(This table is the v1 split. The v3 packages WP1–WP5 and their files are in
`docs/research/PARITY_PLAN.md` §4.0: assessments & practice loop, lesson & print, navigation &
search, progress & settings, report a mistake.)

Stub files already exist with the exact exported signatures each owner must implement.
**Keep those signatures.** You may add new exports. If you need something from another
owner's module that isn't in its contract, write a small local helper in your own area and
mention it in your report — don't edit their files.

Cross-module imports go through the contracts only:
- Engine: `src/engine/api.ts` (plus types from `src/engine/types.ts`). Code that only regenerates
  problems (no answer checking, e.g. the mistakes log) imports `src/engine/problems.ts` instead, so
  it doesn't need the answer parser. No skill imports the checker or the parser (Dec 2026:
  `engine/sound.test.ts` checks it), but they still reach every page's first load another way:
  the header's `lib/nextStep.ts` imports `components/assessment/copy.ts`, which imports
  `keepTogether` from `components/home/testRows.ts`, which imports `assessment/storage.ts`, which
  imports `problem/responses.ts`, which imports the `engine/api` barrel (and with it the checker).
  Importing `keepTogether` from
  `components/home/keepTogether.ts` (a leaf with no imports) cuts that chain (about 48 KB raw, 16 KB
  gzip, measured Dec 5).
- Progress: `src/lib/progress/store.ts`, `selectors.ts`, `account.ts`.
- Math rendering: `src/components/math/MathText.tsx` (`MathText`, and `Tex`, which lives in `Tex.tsx`
  and MathText re-exports). Inline layout is shared with the lesson notes (`renderInline.tsx`).
- Content: `src/content/index.ts`.
- UI kit: `src/components/ui/*` (D). Until D's kit exists, others use plain Tailwind
  with the design tokens; integration will unify.

## Content model (see `src/content/types.ts`, `src/engine/types.ts`)

Course → Unit → Lesson (unit numbers may be 5.5). A lesson has an optional `video`, short
`notes` ("Key ideas"), `goals` ("I can …"), a `notesDoc` (the written lesson, one section per
video chapter: text, boxed rules, "Remember" tips, two-column worked examples, quick checks,
pause-and-think prompts), a list of `skills` and a `practice` spec (`{ skillId, count,
difficulty? }` items, ~20 min). There is no lesson quiz. A unit may set `test: { targetMinutes,
extraItems? }` (default 30 min) and the course `exam: { targetMinutes }` (90 min); the items
themselves are derived from the recorded lessons.

A **Skill** is a deterministic, seeded problem generator. `generate(rng, opts)` returns a
`Problem` (pure data): a stem, 1+ parts, each part with an `answer`, `misconceptions`
(predictable wrong answers + explanation) and `steps` (worked solution in the video's
method). Stems and prompts print on paper as they are, so how to type an answer goes in the
optional `tip` of the problem or a part, shown on screen only (Dec 2026). Store only `{ skillId,
seed, difficulty, targetMisconception }` to regenerate.

Answer kinds: `numeric`, `expression` (numeric-equivalence check; `displayLatex` shows the answer
in the form the question asks for, such as a tangent line in standard form, while the check uses
`latex`), `choice`, `tuple` (point/vector), `set` (unordered numbers).

## Answer checking & feedback (engine, B1)

`checkPart(part, response)`:
1. Blank → `generic: 'blank'`. Unparseable → `generic: 'unparseable'` (never throw).
2. Compare to the correct answer:
   - numeric/tuple/set: parse each LaTeX value with `src/engine/latex` (`\frac`, `\sqrt`,
     decimals, `3/4`, negative signs, `\pi`, `e`), compare within tolerance (default 1e-6
     absolute **or** 1e-9 relative).
   - expression: parse student + correct LaTeX; evaluate both at sample points seeded by the
     answer's LaTeX in `sampleRange` (`src/engine/samples.ts`: of up to 32 points, those of the
     first 8 where both are finite, then later points only until at least 4 are); equal if all
     within 1e-6 relative/absolute. Accept
     `y=`/`f'(x)=` prefixes typed by the student (strip them). Treat implicit multiplication
     sensibly (`2x`, `x\sin x`). An unbraced `\log` base is one digit, as MathLive writes it
     (`\log_54x` is log base 5 of 4x; the parser's deliberate difference 7).
   - choice: `choice.correct`.
3. If wrong, look for a matching misconception (`wrongAnswer`, same comparison) → attach it.
   Still wrong and no misconception (not tuples): reread the powers of a number or of e that
   the answer box may have ended too early (MathLive's smartSuperscript sends 3^2x as 3²x) or
   too late (after a bracket the box stays in the power until →, so e^(3x)(6x+7) puts (6x+7)
   in the power). `powerReadings` in `src/engine/powerReadings.ts` lists the readings; one
   equal to the correct answer → correct with `readAs`, else one equal to a misconception's
   `wrongAnswer` → that misconception with `readAs`. Powers of x are never reread, and an
   answer right as typed is never reread. The same way (Dec 2026), `\ln n(…)` is reread the
   course's way, as (ln n)(…) (`src/engine/lnReadings.ts`; the parser reads ln(n·(…))): a reading
   equal to the answer or to a misconception's `wrongAnswer` sets `lnReadAs` (both fields when a
   power was reread too).
4. Else detect generic patterns: `sign` (= −correct), `factor` (constant ratio ≠ 1 at all
   sample points), `rounding` (within 1% but outside tolerance), `partial-set`,
   `wrong-order` (tuple values right, slots wrong).

Feedback copy (`FeedbackPanel.tsx`; one tier since Dec 2026, owner message 1): correct → a
short celebration and "See the solution" collapsed. Wrong, at once on the one Check → "Not
quite" (with "N of M parts correct" on a multi-part question), your answer beside the correct
answer, why it is wrong (the misconception, else the generic pattern, else a pointer to the
steps), "How to solve it" step by step, and "Rewatch how it's done (m:ss)" (or the moment's
own label) when `problem.video` is set; then "Next question" (`PracticeRunner.tsx`). There is
no "Try again": the answer and the steps are already on screen. "Show me how" → the same
panel under "Here's how to do it", counted as left blank. That one Check is what counts, for
the score and for review. When `readAs` is set, every view adds `powerReadNote` (`messages.ts`): how the answer was read,
and to put a longer power in brackets and press → to leave it. When `lnReadAs` is set, it says the
answer was read as ln n times the bracket after it, "the way the lessons write it"; one note when
both are set (`readNote`). The mistakes log stores a power reading (`readAs`) as the answer; an
ln-only reading keeps the answer as typed (`responses.ts`). Stems and prompts
carry no typing tips; a question's `tip` shows under its stem or part prompt on screen. After a
Check the page stops with the verdict under the header (`feedbackScroll.ts`), and the action row
stays on screen (pinned on phones, sticky from 640 px).

## Sessions & assessments (engine)

- `buildPracticeSet(lesson)`: expand `lesson.practice.items` into refs with fresh random
  seeds, ordered by difficulty ascending, interleaving skills. Target ≈ `targetMinutes`
  (topped up below 80 %, trimmed above 125 %).
- `src/engine/assessments.ts` (re-exported from `api.ts`):
  - `buildUnitTest(unit)` / `unitTestBlueprint(unit)` and `buildExam(course)` /
    `examBlueprint(course)`: one item per skill of every **ready** lesson in scope, at
    difficulty 2; while the estimate is over the target the longest item drops to a shorter
    variant, so a tight unit test runs on every skill's shortest variant. Second items
    (authored `extraItems` first, then automatic
    ones, at most 2 per skill) are added only while they fit, so they are the first thing the
    clock drops (they never take the estimate past the target: only coverage can); skills are
    never dropped. The plan depends only on the content, never on the learner's progress, so
    a blueprint's questions, marks and `minutes` are exactly what every attempt gets, and
    `minutes` is the time limit the timer runs (`TimedAssessment` takes it as a prop; an
    item's time is its skill's average `estSeconds`, sampled widely when it varies by case).
    The limit is the estimated total rounded up to
    5 minutes (the exam has one part per unit). Laid out
    K/U → Application → Thinking → Communication, fresh seeds every attempt.
    **Don't write current counts into docs; they change with every lesson.** For today's
    questions, marks and limits of each unit test and the exam, run
    `npx tsx scripts/measure-assessments.ts` from `site/` (about 10-20 s). The ceilings the suite
    enforces are in `src/engine/assessments.test.ts`.
  - The course pages don't plan tests (Dec 2026): the home page, the unit page, each lesson's unit
    test line and the header's Up next read the numbers from `src/content/assessmentFacts.generated.ts`
    through `src/content/assessmentFacts.ts` (`unitTestFacts`, `examFacts`). Each stored plan has a
    key of the skills, target time and extras it was planned from; a unit or course whose key
    differs is planned by the engine as before, so the numbers are always the engine's.
    `npx tsx scripts/assessment-facts.ts` rewrites the file (`--check` only checks), and
    `src/content/assessmentFacts.test.ts` fails until it matches. The unit test and exam pages
    still plan on render; Start plans the attempt (`buildUnitTest`, `buildExam`).
  - The start screen's instructions line is true for every question the test can hold
    (`instructionsFor` in `components/assessment/AssessmentIntro.tsx`): exact answers, or "unless a
    question says you may round" when some questions (related rates) take a rounded answer, or the
    worksheet's rounding rule if every question does.
  - `buildSkillPractice` and `buildMasteryChallenge` were removed with the redesign (Nov 28;
    `api.test.ts` checks they are gone). Old saved sessions of those modes still replay.
  - `estSeconds` on every generated problem is the expected time for an average student at
    test pace (working on paper, typing the final answer); practice and test lengths are sums
    of it.
- `buildReviewSet(progress, { lessonId?, max = 10 })`: personalised. Score each skill by
  recent wrong attempts (decay by age), open misconceptions, low mastery. For each chosen
  skill emit refs with `targetMisconception` = one of its open misconceptions (round robin),
  fresh seeds, difficulty = the difficulty they got wrong (or one lower if they've failed
  it twice). Never return an empty list if any attempt exists — fall back to lowest-mastery
  skills. Returns [] only for a brand-new learner.
- `estimateMinutes(refs)`: sum of generated `estSeconds` / 60.

## Mastery rules (progress)

Levels: not-started → attempted → familiar → proficient → mastered (points 0/0/50/80/100).
The full rules (with spaced review) are in the header of `src/lib/progress/mastery.ts`.
Applied per skill:
- Any attempt moves `not-started` → `attempted`.
- **Practice (or an old skill-practice set) finished:** accuracy ≥ 70 % → at least `familiar`;
  100 % (and ≥ 2 questions) → at least `proficient`. Never lowers a level, never grants
  `mastered`. One miss redeemed by the bonus question counts as 100 %. The bonus answer is saved
  with the set's session id but not as one of its answers (Dec 2026), so a missed bonus leaves the
  score as it was; a redeemed one still joins its kind's tally (`endOfSessionAttempts`), so a kind
  asked once, missed and redeemed ends 2 of 2. Sets saved before that are read the new way where
  it can't lower a level (`settleBonusAnswers` in `store.ts`; new sets have ids starting `p2-`).
- **Timed unit test or exam handed in (or timed out):** all correct on the skill → up one level
  (max `mastered`); all wrong → down one (never below `attempted`); a split (e.g. 1 of 2 on the
  exam) → no change (PARITY_PLAN §2.1). Blanks count as wrong. An
  untimed unit test, or a test that was started but never handed in, changes no levels.
- **Mastery challenge (removed Nov 28; old saved sets still replay):** 2 of 2 → up one (may
  reach `mastered`); 0 of 2 → down one; 1 of 2 → no change.
- **Every mode:** a wrong answer adds its misconception to `openMisconceptions`; a correct
  answer on a targeted misconception removes it.
- Lesson level = lowest level across its skills. Mastery % everywhere = "X of Y skills
  Proficient or higher" over the skills of ready lessons. No nagging: course and unit pages show
  no "0%" before the first checked answer, the weekly streak appears only once earned, and
  Up next is hidden for a brand-new visitor.

## Server API (A) — JSON, cookie session

All under `/api`. Session cookie `tg_session` (httpOnly, SameSite=Lax, Secure in prod,
30-day sliding). Passwords hashed with `crypto.scrypt` (N=16384, r=8, p=1, 16-byte salt).

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/health` | – | `{ ok: true }` |
| POST | `/api/auth/signup` | `{ username, password }` | `201 { account }` + cookie. 409 `{ error: 'username_taken' }`, 400 `{ error: 'invalid_username' \| 'weak_password' }`, 429 `{ error: 'rate_limited' }` with `Retry-After` (the per-IP or the overall hourly limit) |
| POST | `/api/auth/login` | `{ username, password }` | `{ account }` + cookie. 401 `{ error: 'bad_credentials' }`, 429 `{ error: 'rate_limited' }` with `Retry-After` |
| POST | `/api/auth/logout` | – | `{ ok: true }` (clears cookie) |
| GET | `/api/me` | – | `{ account }` or 401 |
| GET | `/api/progress` | – | `{ state: ProgressState \| null, version: number }` (401 if signed out) |
| PUT | `/api/progress` | `{ state, baseVersion }` | `{ version }` or 409 `{ error: 'conflict', state, version }` |
| POST | `/api/auth/change-password` (alias `/api/auth/password`) | `{ currentPassword, newPassword }` (or `{ current, next }`) | `{ ok: true, account }`; signs out every other session and sets a fresh cookie. 401 `unauthenticated`, 400 `invalid_body` \| `weak_password`, 403 `bad_credentials` (wrong current password, deliberately not 401); tries are counted per session, not per account (another session can never lock the owner out): the 11th try in 10 minutes signs that session out, 401 `too_many_tries` |
| POST | `/api/reports` | `{ kind, category, message?, context }` (whitelisted fields only; no email, name or IP is ever stored) | 201; 429 with `Retry-After` past 20 / IP / hour (2000 / hour overall) |
| GET | `/api/reports` | header `x-admin-token` | 404 unless `ADMIN_TOKEN` (16+ chars) is set; 403 on a wrong token |
| POST | `/api/stats` | `{ v: 1, e: [[metric, key, bucket, n?], …] }` as `text/plain` (or JSON), at most 60 counts and 8 KB, no cookie | 204 (also when counts were dropped, or under GPC/DNT); 400 `invalid_body`, 403 `cross_site_request`, 413, 415, 429 with `Retry-After`. See "Anonymous counts" below |

Username: 3–24 chars `[a-zA-Z0-9_.-]`, case-insensitive unique. Password: 6 to 200 characters,
counted in code points; the client checks the same limits first (Dec 2026: "Use 200 characters or
fewer.", client-only code `password_too_long`), and the server answers `weak_password`.
Login rate limit: 10 failures / 10 min per IP+username, each try counted before the password check
(so tries sent at the same time count too); a right password under the limit clears it. Sign-ups:
300 / IP / hour and 1000 / hour overall (`SIGNUP_GLOBAL_LIMIT_PER_HOUR`), counted before the
password is hashed too. Progress body limit 4 MB (`PROGRESS_BODY_LIMIT`); every
JSON route reads its body through `jsonBody(limit)` in `server/http.ts`, never `express.json`
directly. `PUT /api/progress` stores only the ProgressState fields the client reads
(`schemaVersion`, `deviceId`, `updatedAt`, `videos`, `attempts`, `sessions`, `skills`, `baseline`,
`firstVisit`; at most 4000 attempts and 3000 sessions), so an account can't be used to park
arbitrary JSON.
`account = { username, createdAt }`.

Errors no route answers itself get a code that matches their status (Dec 2026, `clientErrorCode`
in `server/http.ts`): 403 `forbidden`, 412 `precondition_failed`, 415 `unsupported_media_type`,
400 `invalid_body` (a body that couldn't be read) or `invalid_json`, 404 `not_found`, 413
`payload_too_large`, 416 `range_not_satisfiable`, 500 `server_error`, and `bad_request` for any
other 4xx. The table above is
the learner's API; `server/README.md` lists every route (delete account, the admin and worker
APIs) and every code.

## Sync (C)

`src/lib/api.ts` wraps fetch. On sign-up: PUT local state. On sign-in: GET server state,
`mergeProgress(local, remote)` (union attempts/sessions by id; videos take max; recompute
skills from merged attempts + sessions by replaying in time order); when the merge differs from
this device's copy, `replaceProgress` takes it first (reading practice sets saved the old way the
new way), and that settled copy is what is PUT and fingerprinted (Dec 2026). While signed in:
debounce-push 3 s after changes; on 409 merge + retry.
Sign-out starts with one last upload (`uploadBeforeSignOut`, at most 4 s); when that didn't reach
the account, the site's Sign out buttons ask "Sign out now?" first (`useSignOutFlow`,
`SignOutConfirm`), and a signed-in reset asks "Reset progress now?" (`resetFlow.ts`) instead of
deleting progress that never synced. A sign-out that can't reach the server is finished later
(`tangent.account.logout`, retried at start-up and on `online`). "Report a mistake" sends no
cookie unless the dialog said the report is linked to the account and that account is still signed in when it goes out.

**Size and history.** `attempts` stays under MAX_ATTEMPTS (3000) without losing any level:
past the cap the oldest answers are folded into `state.baseline` (the skills as they stood at a
cut-off that never splits a finished session, plus level-up moments for the weekly streak), and
every replay (`recomputeSkills`, level changes, merges) starts from it. Older wrong answers stay
for the mistakes log while there is room; correct answers beyond the newest 500 lose their
snapshots and typed answers. Sessions are capped at 2000 (folded ones go first). Imported or
synced data is validated: records with times in the future (more than a day of clock skew) or
before 1970 and ids that are Object.prototype names are dropped.
Pull on window focus. Offline → `status: 'offline'`, retry later. Anonymous learners send no
progress and no identifier. The only API calls without an account are the anonymous counts in
lib/stats (POST /api/stats, text/plain, no cookie), skipped under GPC, DNT or the Settings switch.

## Anonymous counts (lib/stats, server/stats.ts)

The learner site counts usage without identifying anyone (the Privacy page says this in plain
words). Wire format, metrics and the admin report shape: `src/lib/stats/contract.ts`.

- **Client** (`src/lib/stats`): `startStats(router)` in App.tsx. `index.ts` is a small stand-in,
  the only stats code that loads before the first render (it imports only config and the progress
  store). It takes the progress baseline at startup, then keeps route changes, the pages' own calls
  and progress changes with their source, in order (at most 100 page views and calls; past 100
  progress changes the newest join the last), until the counting code, `runtime.ts`, loads with `import()` after
  the load event and idle (`requestIdleCallback` with a 5 s deadline, 1 s after load without it,
  10 s if the load event never comes). It hands them over then, so the first page view and early
  progress (a skill practice link starts its session as the page mounts) are counted once; a visit
  closed before that is not counted. `pages.ts` turns route changes
  into page kinds (never addresses) and lesson/unit ids; `derive.ts` diffs this tab's own progress
  changes (`subscribeChanges`, source `'local'`; sync merges and other tabs only move the baseline,
  a reset clears the marks); `marks.ts` keeps what was already counted in `tangent.stats.v1` so
  once-per-browser and once-per-day counts go out once; `queue.ts` merges and sends (30 counts,
  60 s, or tab hidden; `fetch` with `text/plain`, `credentials: 'omit'`, no Referer, `keepalive`;
  no retries; a 429 pauses counting for 10 min, and nothing is marked as counted during the
  pause). Only what a change adds is counted: progress from before the page loaded is the
  baseline, not sent. `consent.ts`: nothing under GPC, DNT, automation (unless
  `tangent.stats.debug=1`), on /admin, or with the Settings switch off (`tangent.stats.off`).
  The progress `deviceId` is never sent; there is no tab or session id.
- **Server**: `POST /api/stats` is mounted after CORS and before the CSRF guard, cookieParser and
  the session, so it never reads a cookie. Checks in order: POST only; `Sec-Fetch-Site:
  cross-site` 403; Origin missing or not this server's / a CORS_ORIGINS one 403; `Sec-GPC: 1` or
  `DNT: 1` 204 (body unread); bot user agents 204, curl included, so a smoke test needs a
  browser user agent (`curl -A 'Mozilla/5.0 ...'`; `STATS_ALLOW_BOTS=1` lifts this outside
  production for headless end-to-end runs); 6000 requests / IP / hour (daily-rotating HMAC
  of the IP, never the IP) and 60000 / hour overall, 429 with `Retry-After`; `text/plain` or
  `application/json` (415) up to 8 KB (413); a batch per `parseBatch` (400). Counts are added up
  in memory and written once a minute, when 20,000 keys are pending and on shutdown, to
  `stats_daily` and `stats_total` (`server/statsStore.ts`). Caps per Eastern day: 5000 new
  (metric, key, bucket) and 20,000 new daily rows; 200,000 `stats_total` rows ever (a cap
  reached is logged once a day, name and day only). `beat` (one per request) only feeds "on the
  site now": beats in the last 120 s (a tab beats at most once in 2 minutes, across reloads and
  full page loads in it: `src/lib/stats/runtime.ts`), kept per second in memory, never stored; the 15-minute
  strip is that same count taken each minute. Daily rows older than 400 days are purged hourly.
  Sign-ups, sign-ins and failed sign-ins are counted by the server (`auth.*`, exempt from the
  caps), without the username.

## Design direction (D sets it; everyone follows)

- Friendly, confident, uncluttered; built for 15–18-year-olds on phones. Not childish.
- Tokens only (see `src/index.css`). Since the Nov 30 redesign the system is `docs/REDESIGN.md`
  section 3: imdday-style greys and white ("grey" and "graphite" themes), one family (*Inter
  Tight*, plus JetBrains Mono), rows divided by 1 px lines, white pills. (Before it: Bricolage
  Grotesque and Figtree, a cobalt brand and a marigold accent.)
- Students see no levels per kind of question (Nov 28): progress shows in lessons, units and
  questions only. The engine still keeps skill levels to pick questions and schedule review.
- Dark mode via tokens. Every interactive element keyboard-accessible, visible focus,
  44 px touch targets (the on-screen math keyboard's keys are the one exception to the width:
  44 px tall, about 29 px wide on a 320 px phone), WCAG AA contrast. `prefers-reduced-motion`
  respected.
- No emojis in UI chrome. Copy is plain, encouraging, Canadian spelling (colour, centre), except
  "practice" for the noun and the verb alike (never spelled with an s; src/spelling.test.ts checks).
