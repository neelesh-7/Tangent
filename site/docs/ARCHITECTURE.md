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
hand-build route addresses. Old id-style links still resolve.

The site keeps the original rich design. The owner asked for a simpler site on Nov 5, rejected the
stripped-down redesign that followed ("too too simple"), and it was reverted. What he wants is clear
navigation (where am I, what's next), not less content. Confirm the scope of any big layout change
with him first. `docs/HANDOFF.md` section 3 is the authoritative page-by-page description; this is
the summary.

- **Header (desktop):** Tangent logo (home), **Units**, **My progress**, **Review**. The account
  menu ("Save progress") shows on the server build only. No header search, no theme toggle.
- **Mobile tab bar:** Home, Units, Review, Progress. Hidden on practice, test, exam and challenge
  pages (`FEATURES.focusModeRoutes`).
- **Footer:** logo, `ABOUT_LINE` and `REGION_LINE`; Learn (each unit, Review my mistakes, My
  progress); You (Settings, Contact us, plus Save progress and Report a mistake on the server
  build); "Coming soon: Vectors"; "© 2026 Tangent · Free for every student." and a disclaimer.

| Page | Route | What is on it |
|---|---|---|
| Home | `/` | Hero: headline, sub-copy, review-due and weekly-streak chips, an interactive tangent-line plot. The buttons depend on the visitor: a brand-new visitor sees "Start learning" (opens the Unit 1 page); a visitor with an Up next step sees the Up next card plus "All units"; anyone else sees "All units" and "My progress". Below: KeepGoing cards for returning visitors (the mastery challenge once unlocked, "Practice the final exam"), the Units section (`UnitsOverview`), and the account strip (server build only). |
| Units | `/units` | `UnitsOverview` with an h1: the Ontario curriculum note with strands A/B/C, each unit with its lesson count, "Coming soon: Vectors". |
| Unit | `/course/<course-slug>/<unit-slug>` | Breadcrumb "Units › Unit N"; h1 "Unit N: Title"; summary; skills card; Up next card. One row per lesson that opens into its details (the Up next lesson starts open): number, title, Extension badge, summary, a Learn cell (video length, % watched), a Practice cell (question count, about 20 min, best %, Practice button) and a Resources row (Notes (blank), Notes (filled in), Worksheet, Solutions; each opens in a new tab). Then the unit test section, "Unit resources" (4 print packages), previous and next unit. |
| Lesson | `/course/<course-slug>/<unit-slug>/<lesson-slug>` (`?t=<sec>` starts the video there) | Breadcrumb; "Lesson N.M" eyebrow and Extension badge; h1; "What you'll learn" goals; mastery squares after activity. Video player (720p on the static site; callouts, captions, speed, PiP, keyboard shortcuts; an end card with Practice, the unit test or next lesson, Replay). Below it: the "Up next: Practice" bar, a review-your-mistakes card when the lesson has mistakes, tabs **Notes** and **Transcript**, previous / next lesson. |
| Practice | `/practice/<lesson-slug>` (an old link's query, such as `?skill=<key>`, is ignored) | No start screen: the page opens on question 1. Runner: Show a hint (before checking), Show me how, Check. Every Check shows the full feedback at once: a wrong answer shows your answer beside the correct one, why it is wrong, the worked solution step by step and a Rewatch link, then Next question; there is no second try. The one Check is what counts. Then a bonus question and an end card. |
| Unit test | `/test/<unit-slug>` (`?mode=untimed` for an untimed version that changes no levels) | Intro: sections, marks, calculator rule, best attempt. Timed; an attempt resumes after a reload and is handed in when time runs out. Results: marks, Ontario level per category, a per-question review. |
| Practice exam | `/exam/<course-slug>` | One part per unit, sectioned by category, one sitting. |
| Mastery challenge | `/challenge/<course-slug>` | 6 questions on 3 skills; unlocks at 3 skills Familiar or higher plus 1 Proficient or higher; once per 12 h. Linked from the home page cards. |
| Review | `/review` (`?lessonId=<lesson-slug>`, `?focus=due`) | A personalised set: mistakes first, then skills due for spaced review, then the weakest skills. |
| My progress | `/progress` | Tabs Overview, Activity, Mistakes. |
| Settings | `/settings` | Display (theme, reduce motion); Video (captions, speed, and video quality on the server build only); Progress (weekly streak); Your data (download, import, reset); Account (server build only). |
| Account | `/account` | On the static site it explains that there are no accounts and progress saves in this browser. |
| Print pages (no app chrome) | `/print/notes/<lesson-slug>?v=blank\|filled`, `/worksheet/<lesson-slug>?seed=N[&v=solutions]`, `/print/unit/<unit-slug>?kind=notes\|notes-filled\|workbook\|workbook-solutions` | Printables. The worksheet seed is fixed per lesson, so a worksheet and its solutions always match; "New questions" picks a random seed. |
| Redirects | `/courses` and `/course/<course-slug>` → `/units`; `/search` → `/`; `/quiz/<id>` → practice; old id-style links (for example `/practice/mcv4u.u2.power-rule`) still resolve. | |

Removed on purpose (ask the owner before bringing any back): the course and courses pages, the
search page and header search, the header theme toggle, lesson quizzes, the home "How it works"
section, the hero checklist and "University prep" pill, the lesson summary, side cards, resources
box and Chapters / Corrections tabs, and the "Practice a skill" sections. `docs/HANDOFF.md`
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
  problems (no answer checking, e.g. the mistakes log) imports `src/engine/problems.ts` instead, which
  keeps the answer parser out of that page's bundle.
- Progress: `src/lib/progress/store.ts`, `selectors.ts`, `account.ts`.
- Math rendering: `src/components/math/MathText.tsx` (`MathText`, `Tex`).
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
method). Store only `{ skillId, seed, difficulty, targetMisconception }` to regenerate.

Answer kinds: `numeric`, `expression` (numeric-equivalence check), `choice`, `tuple`
(point/vector), `set` (unordered numbers).

## Answer checking & feedback (engine, B1)

`checkPart(part, response)`:
1. Blank → `generic: 'blank'`. Unparseable → `generic: 'unparseable'` (never throw).
2. Compare to the correct answer:
   - numeric/tuple/set: parse each LaTeX value with `src/engine/latex` (`\frac`, `\sqrt`,
     decimals, `3/4`, negative signs, `\pi`, `e`), compare within tolerance (default 1e-6
     absolute **or** 1e-9 relative).
   - expression: parse student + correct LaTeX; evaluate both at ≥ 6 random points in
     `sampleRange` (skip points where either is undefined/non-finite; require ≥ 4 valid);
     equal if all within 1e-6 relative/absolute. Accept `y=`/`f'(x)=` prefixes typed by
     the student (strip them). Treat implicit multiplication sensibly (`2x`, `x\sin x`).
   - choice: `choice.correct`.
3. If wrong, look for a matching misconception (`wrongAnswer`, same comparison) → attach it.
   Still wrong and no misconception (not tuples): reread the powers of a number or of e that
   the answer box may have ended too early (MathLive's smartSuperscript sends 3^2x as 3²x) or
   too late (after a bracket the box stays in the power until →, so e^(3x)(6x+7) puts (6x+7)
   in the power). `powerReadings` in `src/engine/powerReadings.ts` lists the readings; one
   equal to the correct answer → correct with `readAs`, else one equal to a misconception's
   `wrongAnswer` → that misconception with `readAs`. Powers of x are never reread, and an
   answer right as typed is never reread.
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
and to put a longer power in brackets and press → to leave it. The mistakes log stores that
reading as the answer. Stems carry no typing tip for powers.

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
  - `buildSkillPractice(skillId)`: 4 questions at difficulties 1, 2, 2, 3.
  - `buildMasteryChallenge(progress, course)`: 6 questions on 3 skills (due for review, then
    open misconceptions, then Familiar → Mastered, least recently seen first); unlocks at
    3 skills Familiar+ and 1 Proficient+, at most one per 12 hours.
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
- **Practice or skill practice finished:** accuracy ≥ 70 % → at least `familiar`; 100 % (and
  ≥ 2 questions) → at least `proficient`. Never lowers a level, never grants `mastered`. One
  miss redeemed by the bonus question counts as 100 %.
- **Timed unit test or exam handed in (or timed out):** all correct on the skill → up one level
  (max `mastered`); all wrong → down one (never below `attempted`); a split (e.g. 1 of 2 on the
  exam) → no change (PARITY_PLAN §2.1). Blanks count as wrong. An
  untimed unit test, or a test that was started but never handed in, changes no levels.
- **Mastery challenge:** 2 of 2 → up one (may reach `mastered`); 0 of 2 → down one; 1 of 2 →
  no change.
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
| POST | `/api/auth/signup` | `{ username, password }` | `201 { account }` + cookie. 409 `{ error: 'username_taken' }`, 400 `{ error: 'invalid_username' \| 'weak_password' }` |
| POST | `/api/auth/login` | `{ username, password }` | `{ account }` + cookie. 401 `{ error: 'bad_credentials' }`, 429 `{ error: 'rate_limited' }` |
| POST | `/api/auth/logout` | – | `{ ok: true }` (clears cookie) |
| GET | `/api/me` | – | `{ account }` or 401 |
| GET | `/api/progress` | – | `{ state: ProgressState \| null, version: number }` (401 if signed out) |
| PUT | `/api/progress` | `{ state, baseVersion }` | `{ version }` or 409 `{ error: 'conflict', state, version }` |
| POST | `/api/auth/change-password` (alias `/api/auth/password`) | `{ currentPassword, newPassword }` (or `{ current, next }`) | `{ ok: true, account }`; signs out every other session and sets a fresh cookie. 401 `unauthenticated`, 400 `invalid_body` \| `weak_password`, 403 `bad_credentials` (wrong current password, deliberately not 401); tries are counted per session, not per account (another session can never lock the owner out): the 11th try in 10 minutes signs that session out, 401 `too_many_tries` |
| POST | `/api/reports` | `{ kind, category, message?, context }` (whitelisted fields only; no email, name or IP is ever stored) | 201; 429 with `Retry-After` past 20 / IP / hour (2000 / hour overall) |
| GET | `/api/reports` | header `x-admin-token` | 404 unless `ADMIN_TOKEN` (16+ chars) is set; 403 on a wrong token |
| POST | `/api/stats` | `{ v: 1, e: [[metric, key, bucket, n?], …] }` as `text/plain` (or JSON), at most 60 counts and 8 KB, no cookie | 204 (also when counts were dropped, or under GPC/DNT); 400 `invalid_body`, 403 `cross_site_request`, 413, 415, 429 with `Retry-After`. See "Anonymous counts" below |

Username: 3–24 chars `[a-zA-Z0-9_.-]`, case-insensitive unique. Password: ≥ 6 chars.
Login rate limit: 10 failures / 10 min per IP+username. Sign-ups: 300 / IP / hour and 1000 / hour
overall (`SIGNUP_GLOBAL_LIMIT_PER_HOUR`). Body limit 2 MB. `PUT /api/progress` stores only the
ProgressState fields the client reads (`schemaVersion`, `deviceId`, `updatedAt`, `videos`,
`attempts`, `sessions`, `skills`, `baseline`; at most 4000 attempts and 3000 sessions), so an
account can't be used to park arbitrary JSON.
`account = { username, createdAt }`.

## Sync (C)

`src/lib/api.ts` wraps fetch. On sign-up: PUT local state. On sign-in: GET server state,
`mergeProgress(local, remote)` (union attempts/sessions by id; videos take max; recompute
skills from merged attempts + sessions by replaying in time order), PUT the merge, then
`replaceProgress`. While signed in: debounce-push 3 s after changes; on 409 merge + retry.
Sign-out that can't reach the server is finished later (`tangent.account.logout`, retried at
start-up and on `online`). "Report a mistake" sends no cookie unless the dialog said the report
is linked to the account and that account is still signed in when it goes out.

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
  site now": beats in the last 120 s, kept per second in memory, never stored; the 15-minute
  strip is that same count taken each minute. Daily rows older than 400 days are purged hourly.
  Sign-ups, sign-ins and failed sign-ins are counted by the server (`auth.*`, exempt from the
  caps), without the username.

## Design direction (D sets it; everyone follows)

- Friendly, confident, uncluttered; built for 15–18-year-olds on phones. Not childish.
- Tokens only (see `src/index.css`). Display font *Bricolage Grotesque* for headings,
  *Figtree* for UI/body. Generous whitespace, 14 px card radius, subtle borders over
  heavy shadows. Cobalt brand, marigold accent for streaks/highlights.
- Mastery visual language (Khan-like): small squares per skill —
  none (outline), attempted, familiar, proficient, mastered (filled darkest).
- Dark mode via tokens. Every interactive element keyboard-accessible, visible focus,
  44 px touch targets, WCAG AA contrast. `prefers-reduced-motion` respected.
- No emojis in UI chrome. Copy is plain, encouraging, Canadian spelling (colour, centre), except
  "practice" for the noun and the verb alike (never spelled with an s; src/spelling.test.ts checks).
