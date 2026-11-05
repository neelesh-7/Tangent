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
4. **Every lesson = video + practice (~20 min) + quiz (~20 min, timed).**
   - Practice: instant feedback per question — right/wrong, *why* it was wrong
     (misconception-specific when we can detect it), and the full worked solution using
     the *same method as the video*.
   - Quiz: timed, no feedback until submitted; then score, per-question review with
     explanations.
5. **Personalised review:** generated from the learner's own mistakes — fresh numbers,
   same skill, targeted at the misconception they made. Different for every learner.
6. **Fast, clean, mobile-first.** Most students are on phones.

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
| **B2 — Problem UI & sessions** | `src/components/math/**`, `src/components/problem/**`, `src/components/graph/**`, `src/pages/PracticePage.tsx`, `QuizPage.tsx`, `ReviewPage.tsx`, `WorksheetPage.tsx` | B2 |
| **C — Progress, account, dashboard** | `src/lib/progress/**` (except `types.ts`), `src/lib/api.ts`, `src/components/progress/**`, `src/components/account/**`, `src/pages/ProgressPage.tsx`, `AccountPage.tsx` | C |
| **D — Shell, design, course & lesson pages, video** | `src/components/layout/**`, `src/components/ui/**`, `src/components/video/**`, `src/components/course/**`, `src/pages/HomePage.tsx`, `CoursesPage.tsx`, `CoursePage.tsx`, `LessonPage.tsx`, `NotFoundPage.tsx`, `src/config.ts`, `src/main.tsx`, `src/index.css` (may extend, keep tokens), `index.html`, `public/**` | D |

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

Course → Unit → Lesson. A lesson has an optional `video`, `notes`, a list of `skills`,
a `practice` spec and a `quiz` spec (lists of `{ skillId, count, difficulty? }`).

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

## Sessions (engine, B1)

- `buildPracticeSet(lesson)`: expand `lesson.practice.items` into refs with fresh random
  seeds, ordered by difficulty ascending, interleaving skills. Target ≈ `targetMinutes`.
- `buildQuiz(lesson)`: same from `lesson.quiz.items`, shuffled, fresh seeds every attempt.
- `buildReviewSet(progress, { lessonId?, max = 10 })`: personalised. Score each skill by
  recent wrong attempts (decay by age), open misconceptions, low mastery. For each chosen
  skill emit refs with `targetMisconception` = one of its open misconceptions (round robin),
  fresh seeds, difficulty = the difficulty they got wrong (or one lower if they've failed
  it twice). Never return an empty list if any attempt exists — fall back to lowest-mastery
  skills. Returns [] only for a brand-new learner.
- `estimateMinutes(refs)`: sum of generated `estSeconds` / 60.

## Mastery rules (progress, C)

Levels: not-started → attempted → familiar → proficient → mastered (points 0/0/50/80/100).
Applied per skill:
- Any attempt moves `not-started` → `attempted`.
- **Practice session finished:** per skill in the session, accuracy ≥ 70 % → at least
  `familiar`; 100 % (and ≥ 2 questions) → at least `proficient`.
- **Quiz finished:** per skill in the quiz, all correct → up one level (attempted/familiar
  → proficient max via quiz is fine; proficient → mastered); any wrong → down one level
  (never below `attempted`).
- **Review:** a correct answer on a targeted misconception removes it from
  `openMisconceptions`; any wrong answer adds its misconception there.
- Lesson level = lowest level across its skills; lesson points = average points.
  Course/unit mastery % = average points over all skills in ready lessons.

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

Username: 3–24 chars `[a-zA-Z0-9_.-]`, case-insensitive unique. Password: ≥ 6 chars.
Login rate limit: 10 failures / 10 min per IP+username. Body limit 2 MB.
`account = { username, createdAt }`.

## Sync (C)

`src/lib/api.ts` wraps fetch. On sign-up: PUT local state. On sign-in: GET server state,
`mergeProgress(local, remote)` (union attempts/sessions by id; videos take max; recompute
skills from merged attempts + sessions by replaying in time order), PUT the merge, then
`replaceProgress`. While signed in: debounce-push 3 s after changes; on 409 merge + retry.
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
