# Tangent — architecture & build spec

Working name **Tangent** (placeholder; the name lives in `src/config.ts` → `SITE_NAME`).
A free, Khan-Academy-style learning site for Ontario high-school math (starting with
Grade 12 **MCV4U Calculus & Vectors**, taught the way Peel/GTA schools teach it), later
expanding to university engineering courses.

## Product principles

1. **No sign-up wall.** Like jensenmath.ca: open the site, click a lesson, watch, practise.
   All progress is saved in the browser automatically (localStorage).
2. **Optional, 10-second account.** Username + password. No email, no confirmation,
   no 2FA, no marketing. Creating an account just saves/syncs progress across devices.
3. **Khan-style depth where it matters:** courses → units → lessons; mastery levels per
   skill; My Progress dashboard; mistakes log; personalised review.
4. **Every recorded lesson = video + written notes + practice (~20 min). No lesson quizzes**
   (owner decision). The timed steps are the **unit test** (~30 min) and **one course exam**
   (~1 h 30 min, one sitting, no pause). Unrecorded lessons stay "Video coming soon" with no
   content and never appear in a test.
   - Practice: instant feedback per question — right/wrong, *why* it was wrong
     (misconception-specific when we can detect it), one "Try again", and the full worked
     solution using the *same method as the video*.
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
it from there when you need the plan). Every page, the search index, `nextStep` and the
assessments read the published view, lessons are numbered 1, 2, 3 by their position in it
(`lessonNo` / `numberedTitle` in `courseHelpers.ts`), and the only mention of anything
unpublished is the course's `comingSoon` line ("Coming soon: Vectors") on the home page.

Straight to the point: each screen is its content plus one next action, and every page under the
home page starts with a one-line breadcrumb.

- Header: logo, **Lessons** (`/`), **My progress** (`/progress`); "Sign in" only when accounts are on.
  Footer: one line (name, Settings, "Report a mistake" when reports are on). No mobile tab bar.
- `/` — the lesson list (3Blue1Brown-style): the current lesson as a large video card, one row per
  lesson, "Test yourself" (unit tests, practice exam), "Coming soon: …".
- Lesson — title, video, **Practise this lesson**, printables, the written notes, a folded
  transcript, Previous / Next (after a unit's last lesson: that unit's test). Order lives in
  `components/course/lessonOrder.ts`.
- Practice, review, unit test, practice exam — straight into the runner (tests: one Start), and
  results end in one button: next lesson / unit test, back to lessons, or back to My progress.
- `/courses`, `/course/:c`, `/course/:c/:u` and `/search` redirect to `/`.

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

## Directory ownership (builders work in parallel — stay in your lane)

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
4. Else detect generic patterns: `sign` (= −correct), `factor` (constant ratio ≠ 1 at all
   sample points), `rounding` (within 1% but outside tolerance), `partial-set`,
   `wrong-order` (tuple values right, slots wrong).

Feedback copy (B2 renders it): correct → short celebration + "See the solution" collapsed.
Wrong → headline ("Not quite"), the misconception label + explanation if matched, else a
generic hint for the generic mistake, then the full step-by-step solution expanded, plus
"Rewatch this in the video (m:ss)" when `problem.video` is set.

## Sessions & assessments (engine)

- `buildPracticeSet(lesson)`: expand `lesson.practice.items` into refs with fresh random
  seeds, ordered by difficulty ascending, interleaving skills. Target ≈ `targetMinutes`
  (topped up below 80 %, trimmed above 125 %).
- `src/engine/assessments.ts` (re-exported from `api.ts`):
  - `buildUnitTest(unit)` / `unitTestBlueprint(unit)` and `buildExam(course)` /
    `examBlueprint(course)`: one item per skill of every **ready** lesson in scope, at
    difficulty 2; while the estimate is over the target the longest item drops to a shorter
    variant, so a tight unit test runs on every skill's shortest variant (Unit 1 today: 19
    questions, 35 min, 51 marks). Second items (authored `extraItems` first, then automatic
    ones, at most 2 per skill) are added only while they fit, so they are the first thing the
    clock drops (they never take the estimate past the target: only coverage can); skills are
    never dropped. The plan depends only on the content, never on the learner's progress, so
    a blueprint's questions, marks and `minutes` are exactly what every attempt gets, and
    `minutes` is the time limit the timer runs (`TimedAssessment` takes it as a prop; an
    item's time is its skill's average `estSeconds`, sampled widely when it varies by case).
    The limit is the estimated total rounded up to
    5 minutes (the exam today: 38 questions, 90 min, 110 marks, one part per unit). Laid out
    K/U → Application → Thinking → Communication, fresh seeds every attempt.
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
Pull on window focus. Offline → `status: 'offline'`, retry later. Signed-out users never
hit the network.

## Design direction (D sets it; everyone follows)

- Friendly, confident, uncluttered; built for 15–18-year-olds on phones. Not childish.
- Tokens only (see `src/index.css`). Display font *Bricolage Grotesque* for headings,
  *Figtree* for UI/body. Generous whitespace, 14 px card radius, subtle borders over
  heavy shadows. Cobalt brand, marigold accent for streaks/highlights.
- Mastery visual language (Khan-like): small squares per skill —
  none (outline), attempted, familiar, proficient, mastered (filled darkest).
- Dark mode via tokens. Every interactive element keyboard-accessible, visible focus,
  44 px touch targets, WCAG AA contrast. `prefers-reduced-motion` respected.
- No emojis in UI chrome. Copy is plain, encouraging, Canadian spelling (colour, centre).
