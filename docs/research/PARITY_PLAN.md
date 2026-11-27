# Tangent parity plan: Khan Academy, 3Blue1Brown, jensenmath.ca

> **OWNER DECISIONS — these override anything below (2026-11-04):**
> 0. **NO lesson quizzes.** Remove the per-lesson quiz everywhere (lesson.quiz specs, /quiz route, quiz cards/buttons, end-card Quiz button, quiz history wording). The existing timed-quiz machinery (timer, resume, Ontario sections, [marks], Level results, review) is reused for unit tests and the course exam. Mastered is reached through unit tests, the exam and mastery challenges.
> 1. **Lengths:** lesson practice ~20 min; **unit test ~30 min** timed; **course exam ~1 h 30 min** timed (ONE length — no 3-hour or 45-minute variants, no pause). **Coverage beats the clock:** a unit test must include at least one question of EVERY skill (question type) taught in the unit's ready lessons, and the exam every skill taught in the course's ready lessons; the time limit is derived from the items' estimated times (≈ target, may run somewhat over/under) rather than dropping question types. Ontario sections + [marks] + Level results as in the quizzes.
> 2. **No teacher tools.** Drop WP5.2 (teacher classes, join codes, AssignedWork, /join, /teach, class routes) entirely. WP5 keeps only "Report a mistake" (anonymous, no email).
> 3. **Mastery challenges can raise a skill up to Mastered** (Khan behaviour), not capped at Proficient.
> 4. **Course outline follows the course Drive's units** (see docs/curriculum/COURSE_MAP.md), not the textbook order used below; unit ids in examples here are illustrative.

Written 2026-11-04 by the product planner. It is based on:
- the exploration notes in this folder: `khan-learner.md`, `khan-content.md`, `3b1b.md`, `jensen.md`, and the screenshots in `img/`;
- the curriculum report `reports/MCV4U curriculum misconceptions mastery.md`;
- the code as built: `site/docs/ARCHITECTURE.md` and `site/src/**`.

This document decides what to build next. It is meant to be handed to engineers, so every BUILD or ADAPT item says what to make, how it behaves, the exact copy and numbers, and how we'll know it's done.

## How to read this

**The owner's rules.** The "Why" column cites them by these short tags:

| Tag | Rule |
|---|---|
| **R1** | No sign-up wall. Everything works without an account, and progress is saved in the browser. |
| **R2** | The optional account stays tiny: username + password only. No email, no confirmation, no 2FA, no marketing. |
| **R3** | Solutions and notes follow the method in *our* teacher's videos. |
| **R4** | Mobile-first: 375 px is the design width, 44 px touch targets, no horizontal scroll. |
| **R5** | Straight to the point, the way jensenmath.ca is: few clicks, the same labels everywhere, no clutter. |

**Effort:** S is 1 day or less, M is 2–4 days, L is 1–2 weeks, for one engineer.

**Already built.** The current code already has:
- course, unit and lesson structure, with "Lesson 2.1" numbering, readable URLs and breadcrumbs;
- a custom video player with chapters, resume, speed and captions;
- "Key ideas" notes under the video;
- per-lesson practice with misconception feedback, worked steps and "Rewatch in the video (m:ss)" links;
- "Show me how";
- a timed lesson quiz with an intro screen, resume after reload, a navigator and results;
- personalised review (`/review`);
- a printable worksheet with a seed in the URL and an answer key that includes worked steps;
- My progress: course mastery card, weak spots, mistakes log, practice and quiz history, activity calendar, a *daily* streak stat, and export/reset;
- the optional username + password account with sync;
- dark mode and a mobile tab bar (Home, Courses, Review, Progress).

**In flight. Another team is building these now, so this plan does not re-plan them:**
- video correction pop-ups
- SD/HD switching
- end-of-video card
- Ontario K/U, APP, TH and COM quiz sections with [marks] and Level 1–4 results
- practice bonus question
- spaced review ("Review due")
- a lighter answer checker
- CSP

New work builds *on top of* these. Unit tests and exams reuse the Ontario sections, marks and levels, and the Mastery challenge reuses the spaced-review skill selection.

---

## 0. Summary

### Top 10 features, ranked by how much they help a Grade 12 student

The ranking puts the mandatory written exam first: from 2026–27 it is 25% of the final mark.

| # | Feature | Package | Why it matters most |
|---|---|---|---|
| 1 | **Unit tests**: one question per skill in the unit, timed and Ontario-formatted, plus an untimed practice version | WP1 | This is the test students actually write. Khan's unit tests are untimed, and Jensen has practice tests for only 2 of 6 units. |
| 2 | **Exam practice**: Mini (10 questions, 45 min) and Full (20 questions, 3 h, /100) on Jensen's 4-part blueprint | WP1 | The new mandatory 25% final exam. Neither site offers a timed, marked, cumulative online exam. |
| 3 | **One "Up next" action everywhere** (home, course, unit, lesson bar, end of every set) | WP3 + WP2 | Removes "what do I do now?", the best thing about Khan. It is hidden for brand-new visitors. |
| 4 | **Lesson notes that follow the video section by section**: two-column worked examples, a [play] m:ss link per section, a transcript tab | WP2 | Rule 3 made visible: read it or watch it, with the same examples in the same order. |
| 5 | **Jensen's 4 printable slots per lesson** (Notes blank, Notes filled in, Worksheet, Worksheet solutions), plus unit packages | WP2 | Teachers and students print. Jensen's whole appeal is these four links. |
| 6 | **Course skill grid + unit page** with "X of Y skills Proficient or higher" | WP3 (+WP4 maths) | Shows the whole course in one screen, Khan's best progress view. |
| 7 | **Mastery challenge**: 6 questions, 3 skills × 2, which moves skills up or down | WP1 (+WP4 rules) | Spaced, interleaved retrieval: the strongest evidence-based review format. |
| 8 | **Try again + tiered feedback** in practice, and **4-question skill practice** from any skill square | WP1 | Fixing your own mistake beats reading the answer. Skill practice is the short Khan-style loop. |
| 9 | **Instant search** across lessons, video chapters, notes and skills | WP3 | "chain rule" → the right lesson in one keystroke. Jensen has no search. |
| 10 | **A quiet weekly streak** tied to mastery, plus an optional weekly goal | WP4 | A gentle reason to come back with no nagging, no email and no daily guilt. |

The next most useful items are:
- **11. Report a mistake**: anonymous, no email (WP5).
- **12. Teacher class code**: students share progress optionally, without an account (WP5).
- **13. Activity log with level changes** (WP4).
- **14. On-device Settings page** (WP4).

### Work packages

The five packages can be built in parallel because no two own the same file (see §3). The full ownership table is in §4.0.

| WP | Name | Owns (summary) | Size |
|---|---|---|---|
| **WP1** | Assessments & practice loop | `src/engine/assessments.ts` (new) · `src/engine/session.ts` · `src/components/problem/**` · `src/components/assessment/**` (new) · `src/components/math/**` · Practice, Quiz, Review, UnitTest, Exam and Challenge pages | L |
| **WP2** | Lesson page, notes & printables | `LessonPage.tsx` · `src/components/lesson/**` (new) · `src/components/print/**` (new) · Worksheet, NotesPrint and UnitPrint pages · the lesson-card files in `course/` · `src/content/mcv4u/lessons/**` · `src/content/ontario/**` (new) | L |
| **WP3** | Course & unit navigation, Up next, search | Home, Courses, Course, Unit (new) and Search (new) pages · the rest of `src/components/course/**` · `src/components/layout/**` · `src/components/ui/**` · `src/lib/nextStep.ts` (new) · `src/lib/search/**` (new) | M–L |
| **WP4** | Progress, mastery rules & motivation | `src/lib/progress/**` · `src/lib/api.ts` · `src/components/progress/**` · `src/components/account/**` · Progress, Account and Settings (new) pages | M |
| **WP5** | Teacher classes & Report a mistake | `server/**` · `src/lib/classes.ts` and `src/lib/reports.ts` (new) · `src/components/teacher/**` and `src/components/feedback/**` (new) · Join, Teach and Class pages (new) | L |

There are three phases:
1. **Phase 0.** A lead lands the shared contracts, route stubs and function stubs. That is about one day (§3).
2. **Phase 1.** The five packages run in parallel.
3. **Integration.** One to two days of placement and checks at 375 px and 1280 px.

There is also a **content track**, done by the teacher and a content author: notes documents for the three ready lessons, plus goals and expectation codes. It runs in parallel and only touches data files owned by WP2.

---

## 1. Feature gap table

Abbreviations:
- **Seen on:** KA = Khan Academy, 3B = 3Blue1Brown, JM = jensenmath.ca, Rpt = the curriculum report.
- **Have:** yes, partial, no, or "in flight" (the other team is building it).

### Structure & navigation

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F1 | Course → Unit → Lesson with one numbering scheme (KA, JM) | Same hierarchy everywhere; "Lesson 2.1" in titles | yes | keep | R5. Jensen's three numbering schemes are the counter-example | — | — |
| F2 | Readable URLs, breadcrumbs, prev/next lesson (3B; JM lacks them) | Never lost; shareable links | yes | keep | R5 | — | — |
| F3 | Dedicated unit page (KA) | "About this unit", lesson cards split into Learn and Practice, quiz/test cards, exactly one "Up next" tile | partial (the unit is an accordion section on the course page) | **BUILD** | R5: one place per unit, with its test and print bundles. R4: stacked cards | M | WP3 |
| F4 | Course skill grid (KA) | One square per skill coloured by level, quiz and test markers, tap for name and level | partial (squares per lesson row) | **BUILD** | Shows the whole course at a glance. Khan's best visual | M | WP3 |
| F5 | "Up next for you" + Continue/Level up everywhere (KA) | Exactly one recommended next item | partial (Continue works at lesson level only) | **ADAPT**: item level (video → practice → quiz → unit test), hidden until first activity | R5. Avoids Khan's empty-state nagging | M | WP3 |
| F6 | Shared player shell with sticky "Up next: <type>" bar (KA) | Always one tap to the next thing | partial (pager, end card in flight) | **ADAPT**: a sticky Up-next bar and a unit contents drawer instead of a modal player | R4 | S | WP2 |
| F7 | Instant search with `?q=` URL (3B; KA has no type-ahead; JM has none) | Find a lesson, chapter or skill while typing | no | **BUILD** | R5 | M | WP3 |
| F8 | Explore mega-menu (KA) | Browse dozens of courses | no | SKIP | One course for now. R5 | — | — |
| F9 | "Vectors first at your school? Start here" (Rpt) | Entry point for schools that teach vectors first | no | **BUILD** | Some GTA schools teach vectors first | S | WP3 |
| F10 | Item icons that fill in: video %, ✓ (KA) | Status on each item, not only on the lesson | partial (ring per lesson) | **ADAPT** on unit-page lesson cards | R5 | S | WP3 |

### Lesson / learning

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F11 | Teacher video with chapters, resume, speed, captions (KA, JM) | Core video lesson | yes (+ corrections, SD/HD, end card in flight) | keep | — | — | — |
| F12 | Transcript tab that follows playback; click a line to seek (KA) | Read along, search spoken words, accessibility | no (VTT captions already exist for all 3 lessons) | **BUILD** from the captions | R3: the teacher's own words. a11y | S–M | WP2 |
| F13 | Written lesson that follows the video section by section, with figures from the video (3B) | Read it or watch it: same examples, same order | partial ("Key ideas" bullets) | **BUILD** a `notesDoc`, capped at 600–1,200 words | R3, R5 (3B's 1,000–4,400-word essays are too long) | M (+content) | WP2 |
| F14 | Two-column worked example: step on the left, reason on the right (KA articles) | Makes the method explicit | partial (`SolutionSteps` in feedback only) | **BUILD** inside the notes | R3 | S | WP2 |
| F15 | Non-blocking inline checks, Check disabled until an option is picked (3B, KA) | Think while reading; never blocks | no | **ADAPT**: a "why" for each option, not scored | R5, R3 | S | WP2 |
| F16 | Pause-and-ponder box with Reveal; blurred inline answers (3B) | Light retrieval prompts | no | **ADAPT**: what the student types stays on the device | R1 | S | WP2 |
| F17 | Fill-in blank note + filled twin, printable (JM) | Print it, fill it in during the video | no | **BUILD** from the notes document | R3 (the video *is* the teacher filling in the note), R5 | M | WP2 |
| F18 | 4 fixed resource slots per lesson with the same labels (JM) | Learn the pattern once | partial (worksheet link only) | **BUILD** | R5 | S | WP2 |
| F19 | Worksheet with a final-answers box + full solutions (JM) | Quick self-check, then the full method | yes (the key includes steps) | **ADAPT**: Jensen-style "Answers" box first, and a video time on each solution | R3 | S | WP2 |
| F20 | Unit notes package & unit workbook (JM) | Print a whole unit | no | **BUILD** | Teachers, printing | S–M | WP2 |
| F21 | Learning goals + Ontario expectation codes per lesson (JM unit outline) | "What you'll learn · A3.1" | no | **BUILD** | Trust, and teachers check curriculum fit | S | WP2 |
| F22 | Video that stays on screen while reading (3B lacks it) | Watch and read together on a phone | no | **ADAPT**: an opt-in "Pin video" toggle | R4 | S | WP2 |
| F23 | Contents chip + reading time (3B's table of contents is hidden) | Jump within long notes | no | **ADAPT** | R4 | S | WP2 |
| F24 | Lesson-link preview cards (3B) | Prerequisite peek without leaving the page | no | ADAPT (stretch) | R5 | S | WP2 |
| F25 | "Copy link to this moment" (KA share link) | Send a friend 3:47 of the video | partial (the `?t=` deep link exists) | **ADAPT**: a share button that uses the native share sheet | R4 | S | WP2 |
| F26 | Proof / short recap videos as secondary chips (JM) | Optional extras | no | backlog (needs content) | R5 | S | — |
| F27 | Footnote popovers (3B) | Side notes | no | SKIP | The in-flight correction pop-ups and the "Not in the video" marker cover it | — | — |
| F28 | Interactive canvases (3B) | Explore an idea with a slider | no | backlog (secant → tangent first) | — | M–L | — |

### Practice

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F29 | Instant "why it's wrong" + worked solution in the teacher's method + rewatch link | Tangent's core | yes | keep | R3 | — | — |
| F30 | Retry after a wrong answer, with tiered feedback (Rpt; KA's hints count against you) | Locate & fix → check it yourself → full solution | partial (one check, full solution expanded at once) | **ADAPT** | R3. Feedback evidence in the report | M | WP1 |
| F31 | Skip = counts wrong, shows the solution (KA) | Stuck students see the method | yes ("Show me how") | **ADAPT**: add "Try a similar one" (at most 2 per set, not scored) | — | S | WP1 |
| F32 | Bonus question after exactly 1 miss (KA) | Forgives one slip | in flight | — | — | — | — |
| F33 | 4-question exercise per skill, "3 of 4 to level up" (KA) | Short, focused loop on one skill | no (lesson sets of about 11 only) | **ADAPT**: `?skill=` on the practice route | R5 | S | WP1 |
| F34 | Find-the-error questions (KA) | Grade a worked method | yes (`errorAnalysis` skills) | keep | R3 | — | — |
| F35 | Structured practice that fades scaffolds (KA) | 4 guided steps → 1 → none | no | backlog | Needs generator support | L | — |
| F36 | Keypad showing only the needed keys (KA) | Less clutter on phones | partial (one compact layout) | **ADAPT**: hide keys the answer can't use | R4 | S | WP1 |
| F37 | Scratchpad overlay (KA) | Draw on the question | no | SKIP | R4: finger-drawing on a phone is poor. Students work on paper, as on the exam | — | — |
| F38 | Pop-up RAD/DEG calculator (KA) | On-screen calculator | no | SKIP | Students use their own calculator, the one they'll bring to the exam. R5 | — | — |
| F39 | Related video under each question (KA) | Link to the teaching moment | yes | keep | R3 | — | — |
| F40 | Report a problem (KA link, 3B feedback dialog) | Flag a wrong answer or a typo | no | **BUILD**: anonymous, no email | R2. Content quality | M | WP5 |
| F41 | Checker accepts equivalent forms (KA fails at this) | No "1/2p" traps | yes / in flight | — | — | — | — |
| F42 | Guard after 2 failed sets on a lesson in one day (Rpt) | Points to the video moment and suggests tomorrow | no | **ADAPT** | Avoids unproductive struggle | S | WP1 |

### Assessments

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F43 | Lesson quiz, timed, Ontario sections, Level 1–4 (KA's are untimed) | Mini Ontario test | yes / in flight | keep | — | — | — |
| F44 | Landing card with question count and time up front (KA) | Know the cost before starting | yes (lesson quiz) | reuse for new assessments | R5 | — | WP1 |
| F45 | Unit test, one question per skill (KA) / practice test with marks and KTAC (JM) | Covers every skill in the unit, mixed | no | **BUILD**: timed + untimed practice version | The real test format. Jensen has tests for 2 of 6 units | M | WP1 |
| F46 | Course challenge, 30 questions (KA) / practice final exam (JM) | Cumulative course test | no | **ADAPT** → Exam practice: Mini (10 Q, 45 min) and Full (20 Q, 3 h, /100) | The 25% mandatory exam | M–L | WP1 |
| F47 | Mastery challenge: 6 questions, 3 skills × 2 (KA) | Spaced review that moves levels | partial (`/review` + spaced review in flight) | **ADAPT**: fixed format + level rule, using the spaced-review skill selection | Retrieval and spacing evidence | M | WP1 (+WP4) |
| F48 | Retake with new questions (KA; but a course challenge can't restart) | Try again | yes (quiz) | **ADAPT**: every assessment can be retaken | R5 | S | WP1 |
| F49 | Post-activity summary: skills levelled up / down / same + recommendations (KA) | Honest outcome plus the next step | partial (shows the level now) | **ADAPT**: before → after, with rewatch links | — | S | WP1 (+WP4) |
| F50 | Written solution for every exam question (JM has only 25–53 min videos) | Review without watching an hour | yes (quiz review) | keep for tests and exams | R3 | — | — |

### Progress & motivation

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F51 | 5 levels; Mastered only through mixed assessments (KA) | A transparent ladder | yes | keep | — | — | — |
| F52 | Mastery % = skills at Proficient or above ÷ all skills, shown as "X of Y" (KA, Aug 2026) | Plain counts, no points | partial (average of 50/80/100 points) | **ADAPT** | R5: one number students understand | S | WP4 |
| F53 | Weekly streak tied to mastery, with a visible deadline (KA) | Gentle return reason | partial (daily streak stat) | **ADAPT**: weekly and quiet | A daily streak causes guilt; effort alone shouldn't count | S | WP4 |
| F54 | Optional weekly goal | Self-set target | no | **ADAPT**: off by default | Non-annoying | S | WP4 |
| F55 | Activity log with filters, level change and minutes (KA) | "What did I do this week?" | partial (history lists, calendar) | **ADAPT**: real attempts only, instant | KA logs page visits and lags 10 min | S–M | WP4 |
| F56 | Mistakes log, weak spots, review due | Personalised remediation | yes (+ in flight) | keep | — | — | — |
| F57 | Study dashboard on home (KA's home is a social profile) | Continue, due, assigned | partial | **ADAPT** | R5 | S | WP3 |
| F58 | Misconception cleared only after correct answers in 2 separate sessions (Rpt) | Honest "fixed" status | no (1 correct retry clears it) | **ADAPT** | Evidence in the report | S | WP4 |
| F59 | Levels, energy points, mastery-point numbers, badges, avatars, gems (KA) | Several currencies | no | SKIP | R5. Khan's own notes call this confusing | — | — |

### Account & settings

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F60 | Optional username + password with sync | Cross-device progress | yes | keep | R2 | — | — |
| F61 | Change password, delete account (KA settings) | Basic account hygiene | no | **ADAPT**: no email involved | R2 | S | WP4 UI, WP5 server |
| F62 | Video and accessibility defaults: captions, speed, reduce motion (KA) | Set once | partial (player menu only) | **ADAPT**: on-device Settings page | R1: no account needed | S | WP4 |
| F63 | Export / import / reset progress | Own your data | partial (export, reset) | **ADAPT**: add import (merges) | R1 | S | WP4 |
| F64 | Email prefs, notifications, newsletters, 2FA, linked accounts, birthdate (KA) | — | no | SKIP | R2 | — | — |
| F65 | Dark mode (3B) | — | yes | keep | — | — | — |

### Teacher tools

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F66 | Class code join (KA `/join`) | Students attach to a class | no | **ADAPT**: no student account needed; students choose to share a snapshot | R1, R2 | L | WP5 |
| F67 | Assignments with due dates (KA) | Teacher sets work | no | **ADAPT** (minimal) | — | M | WP5 |
| F68 | Per-question response grid, common wrong answers, CSV (KA reports) | Find class-wide misconceptions | no | **ADAPT** | Our misconception IDs make this unusually good | M | WP5 |
| F69 | Google Classroom / Clever, teacher-made student accounts, roster password resets (KA) | Rostering | no | SKIP | R1, R2 | — | — |
| F70 | Teacher printables (KA resources tab) | Handouts | partial (our printables) | covered by F17–F20 | — | — | — |

### Community / chrome

| # | Feature (seen on) | What it does | Have | Decision | Why | Effort | WP |
|---|---|---|---|---|---|---|---|
| F71 | Q&A discussions with reputation gates (KA) | Community help | no | SKIP | Moderation, minors, stale threads | — | — |
| F72 | Khanmigo AI tutor (KA) | Chat help | no | SKIP | Paid, and it could clash with R3 | — | — |
| F73 | Sign-up banners, hero, 4-step tour, cookie dialog (KA) | Conversion | no | SKIP | R1. We set no non-essential cookies, so no banner | — | — |
| F74 | Contact form requiring name + email (JM, 3B) | Contact | no | SKIP → F40 | R2 | — | — |
| F75 | Donate, Patreon, merch, talent, social bands, MS Teams share (all three sites) | Funding and marketing | no | SKIP | R5 | — | — |

---

## 2. Decisions that shape several packages

These are fixed for v1. Open questions for the owner are in §8.

1. **The mastery ladder:**
   - Practice and skill practice can lift a skill to Proficient at most.
   - Lesson quizzes, unit tests and exams are timed mixed assessments, and the only way to reach **Mastered**. Per skill: all right moves it up one level, all wrong moves it down one (never below Attempted), and a split leaves it where it is.
   - Mastery challenges move skills up or down, but up to **Proficient at most**. Mastered stays tied to timed conditions, as the report recommends and `ARCHITECTURE.md` already specifies.
2. **Mastery %** = (Proficient + Mastered) ÷ all skills in ready lessons. It is always shown as **"X of Y skills Proficient or higher"** plus the %. The bar keeps its per-level segments.
3. **Logging:**
   - Only real attempts are logged, meaning at least one answer checked. Opening a page logs nothing.
   - An assessment that is started but neither submitted nor timed out changes no levels. That is the current "abandoned session" rule, kept.
4. **No nagging:**
   - New visitors see no streak, goal, "0%" or Continue pill until their first checked answer.
   - There are no emails, push notifications or "you lost your streak" modals, ever.
5. **Content scope grows with content:**
   - Every assessment covers **ready lessons only** and says so.
   - Coming-soon lessons appear in navigation and search, dimmed and labelled "Coming soon". They never appear in tests.
6. **Copy:**
   - Canadian spelling ("colour"), except "practice" for the noun and the verb alike (owner, Nov 26 2026: never spelled with an s).
   - No emojis in the UI. Icons come from `src/components/ui/Icon.tsx`.
   - The tone is neutral and task-focused ("Not quite", "One step left"), never "Wrong!".
7. **Licensing:** never copy 3Blue1Brown or Jensen text, figures, PDFs or videos. Copy only structures and behaviours. All notes, solutions and videos come from our teacher.

---

## 3. Phase 0: shared contracts (lead, about 1 day, before packages start)

First rebase on the in-flight branch once it merges. Then land these changes in one commit, so all five packages compile against the same types and stubs. Every stub keeps the signatures below, and its owner replaces the body.

### 3.1 `src/content/types.ts` (contract)

```ts
export interface Lesson {
  // …existing fields
  /** 1–4 "I can …" goals shown under "What you'll learn" */
  goals?: string[]
  /** Ontario expectation codes, e.g. ['A3.1', 'A3.2'] (text lives in src/content/ontario/expectations.ts) */
  expectations?: string[]
  /** the written lesson; follows the video chapter by chapter (rule 3) */
  notesDoc?: NotesBlock[]
}

export interface Unit {
  // …existing fields
  /** authored unit test; omitted → derived by buildUnitTest (1 item per skill, min 9) */
  test?: AssessmentSpec
}

export interface Course {
  // …existing fields
  exam?: ExamSpec
}

export interface AssessmentSpec { items: SetItem[]; timeLimitMinutes: number }

export interface ExamPart { id: string; title: string; unitIds: string[]; marks: number }
export interface ExamSpec {
  parts: ExamPart[]                 // marks sum to 100
  full: { questions: number; minutes: number }   // MCV4U: 20, 180
  mini: { questions: number; minutes: number }   // MCV4U: 10, 45
}

/** `id` is stable (used for saved check answers and ponder notes). */
export type NotesBlock =
  | { id: string; kind: 'section'; title: string; chapter?: number }        // chapter = index into video.chapters
  | { id: string; kind: 'text'; md: string }                                 // [[tangent]] marks a fill-in blank
  | { id: string; kind: 'rule'; title: string; md: string }                  // boxed formula ("Newton's quotient")
  | { id: string; kind: 'remember'; md: string }                             // "Remember:" tip box
  | { id: string; kind: 'example'; title: string; prompt: string;
      steps: { math: string; why: string }[]; answer: string; t?: number }  // t = video second
  | { id: string; kind: 'check'; prompt: string;
      choices: { id: string; label: string; correct: boolean; why: string }[] }
  | { id: string; kind: 'ponder'; prompt: string; reveal: string }
  | { id: string; kind: 'figure'; src: string; alt: string; caption?: string; t?: number }
```

The lead also sets `mcv4u.exam` in `src/content/mcv4u/course.ts`. The parts follow Jensen's blueprint mapped onto our units:

| Part | Title | Units | Marks |
|---|---|---|---|
| P1 | Derivatives & Applications | u1, u2, u5 | 25 |
| P2 | Curve Sketching & Optimization | u3, u4 | 25 |
| P3 | Geometric & Algebraic Vectors | u6 | 30 |
| P4 | Lines & Planes | u7 | 20 |

Unlike Jensen's exam, ours includes first principles (u1), because the curriculum requires it (expectations A1.5, A1.6 and A2.3).

### 3.2 `src/lib/progress/types.ts` (contract)

```ts
export type SessionMode = 'practice' | 'quiz' | 'review' | 'unit-test' | 'exam' | 'challenge'

export interface SessionRecord {
  // …existing fields
  /** what the session covered when lessonId is null (or a single skill for skill practice) */
  scope?: { kind: 'lesson' | 'skill' | 'unit' | 'course'; id: string }
  /** unit test: 'timed' | 'untimed'; exam: 'mini' | 'full' */
  variant?: 'timed' | 'untimed' | 'mini' | 'full'
  /** full exam only: total seconds paused */
  pausedSec?: number
}
export interface QuizMarks { /* …existing */ byPart?: Record<string, CategoryMarks> }   // exam parts
export interface SkillProgress { /* …existing */ firstProficientAt?: number }            // weekly streak
```

Attempts in cross-lesson sessions keep `lessonId` = the lesson that owns the skill, so the mistakes log, weak spots and rewatch links keep working.

### 3.3 Routes in `src/App.tsx` (stub pages land in each owner's file)

| Route | Page (owner) |
|---|---|
| `/course/:courseSlug/:unitSlug` | **UnitPage** (WP3). This replaces "course page scrolled to the unit" |
| `/practice/:lessonId?skill=<skillId>` | PracticePage (WP1), the 4-question skill practice |
| `/test/:unitId` (`?mode=untimed`) | UnitTestPage (WP1) |
| `/exam/:courseId?length=mini\|full` | ExamPage (WP1) |
| `/challenge/:courseId` | ChallengePage (WP1) |
| `/print/notes/:lessonId?v=blank\|filled` | NotesPrintPage (WP2), with no app chrome |
| `/print/unit/:unitId?kind=notes\|notes-filled\|workbook\|workbook-solutions` | UnitPrintPage (WP2), with no app chrome |
| `/search?q=` | SearchPage (WP3) |
| `/settings` | SettingsPage (WP4) |
| `/join`, `/join/:code` | JoinPage (WP5) |
| `/teach`, `/teach/:classId` | TeachPage, ClassPage (WP5) |

The lead adds the matching builders to `paths` in `src/components/course/courseHelpers.ts`: `unitTest`, `exam`, `challenge`, `skillPractice`, `notesPrint`, `unitPrint`, `search`, `settings`, `join`, `teach`. WP3 owns that file afterwards.

### 3.4 Function and component stubs (signatures are the contract between packages)

```ts
// src/engine/assessments.ts (WP1) — re-exported from src/engine/api.ts
export interface Blueprint { questions: number; minutes: number; marks: number; lessonIds: string[]; partial: boolean }
export function unitTestBlueprint(unit: Unit): Blueprint
export function examBlueprint(course: Course, length: 'mini' | 'full'): Blueprint & { parts: { id: string; title: string; marks: number }[] }
export function buildUnitTest(unit: Unit, opts?: BuildOptions & { progress?: ProgressState }): ProblemRef[]
export function buildExam(course: Course, length: 'mini' | 'full', opts?: BuildOptions): (ProblemRef & { partId: string })[]
export function buildSkillPractice(skillId: string, opts?: BuildOptions): ProblemRef[]          // 4 refs
export function buildMasteryChallenge(progress: ProgressState, course: Course, opts?: BuildOptions): ProblemRef[] // 6 refs or []

// src/lib/progress/selectors.ts (WP4)
export function proficientOrHigher(s: ProgressState, scope: Course | Unit | Lesson): { count: number; total: number; pct: number }
export function levelChanges(s: ProgressState, sessionId: string): { skillId: string; before: MasteryLevel; after: MasteryLevel }[]
export function challengeStatus(s: ProgressState, course: Course, now?: number):
  { unlocked: boolean; familiarOrHigher: number; proficientOrHigher: number; doneToday: boolean }
export function weeklyStreak(s: ProgressState, now?: number): { weeks: number; best: number; thisWeekDone: boolean; weekEndsAt: number }
export function activityLog(s: ProgressState, f: { from?: number; to?: number; types?: ActivityType[] }): ActivityRow[]

// src/lib/nextStep.ts (WP3)
export type NextStep = { kind: 'video' | 'practice' | 'quiz' | 'unit-test' | 'challenge' | 'lesson' | 'exam';
  label: string; meta: string; href: string; lessonId?: string; unitId?: string }
export function nextStep(s: ProgressState, course: Course, from?: { lessonId?: string; unitId?: string }): NextStep | null

// src/components/feedback/ReportButton.tsx (WP5)
export function ReportButton(props: { context: ReportContext; variant?: 'link' | 'button'; className?: string }): JSX.Element
// src/components/teacher/AssignedWork.tsx (WP5): renders nothing unless the device has joined a class
export function AssignedWork(props: { courseId?: string; className?: string }): JSX.Element | null
```

**One scoped edit to a frozen file.** After the video team merges, WP2 may add two optional props to `src/components/video/VideoPlayer.tsx` and nothing else:
- `onTimeUpdate?: (sec: number) => void`, throttled to 4 per second
- `controlRef?: Ref<{ seek(t: number): void }>`

---

## 4. Work packages

### 4.0 File ownership

Each path has exactly one owner. "Frozen" files are being changed by the in-flight team: until they merge nobody touches them, and after that the listed owner does.

| Path | Owner |
|---|---|
| `src/content/types.ts`, `src/lib/progress/types.ts`, `src/engine/types.ts`, `src/engine/api.ts`, `src/App.tsx`, `src/content/index.ts`, `src/content/mcv4u/course.ts` | Lead (Phase 0 + integration) |
| `src/engine/assessments.ts` (+test, new), `src/engine/session.ts`, `generate.ts`, `rng.ts`, `fmt.ts` | WP1 |
| `src/engine/latex/**`, `check.ts`, `parse.ts` | frozen (in flight). No planned changes |
| `src/components/problem/**` except `worksheet.css` | WP1 (frozen until merge: `PracticeRunner.tsx`, `ontario.ts`, `Marks.tsx`, `QuizResults.tsx`, `SessionSummary.tsx`) |
| `src/components/assessment/**` (new), `src/components/math/**`, `src/components/graph/**` | WP1 |
| `src/pages/PracticePage.tsx`, `QuizPage.tsx`, `ReviewPage.tsx`, `UnitTestPage.tsx`, `ExamPage.tsx`, `ChallengePage.tsx` | WP1 |
| `src/pages/LessonPage.tsx`, `WorksheetPage.tsx`, `NotesPrintPage.tsx`, `UnitPrintPage.tsx` | WP2 |
| `src/components/lesson/**` (new), `src/components/print/**` (new), `src/components/problem/worksheet.css` | WP2 |
| `src/components/course/LessonCards.tsx`, `LessonBreadcrumb.tsx`, `ComingSoonLesson.tsx` | WP2 |
| `src/content/mcv4u/lessons/**`, `src/content/ontario/**` (new) | WP2 (data, with the content track) |
| `src/components/video/**` | frozen (in flight). Then WP2, but only for the §3.4 props |
| `src/pages/HomePage.tsx`, `CoursesPage.tsx`, `CoursePage.tsx`, `UnitPage.tsx`, `SearchPage.tsx`, `NotFoundPage.tsx` | WP3 |
| `src/components/course/**` (all other files), `src/components/layout/**`, `src/components/ui/**` (additions only, keep existing APIs) | WP3 |
| `src/lib/nextStep.ts` (new), `src/lib/search/**` (new), `src/config.ts`, `src/index.css` (token additions only), `index.html`, `public/**` | WP3 |
| `src/lib/progress/**` (except `types.ts`), `src/lib/api.ts` | WP4 (frozen until merge: `mastery.ts`, `selectors.ts`) |
| `src/components/progress/**`, `src/components/account/**`, `src/pages/ProgressPage.tsx`, `AccountPage.tsx`, `SettingsPage.tsx` | WP4 |
| `server/**` | WP5 (frozen until merge: `csp.ts`) |
| `src/lib/classes.ts`, `src/lib/reports.ts` (new), `src/components/teacher/**`, `src/components/feedback/**` (new), `src/pages/JoinPage.tsx`, `TeachPage.tsx`, `ClassPage.tsx` | WP5 |

**Placements across packages.** When a component from one package appears on another package's page, the *page owner* adds the import and a single line to render it:

| Component (provider) | Where it appears | Page owner who places it |
|---|---|---|
| `ReportButton` (WP5) | `FeedbackPanel` | WP1 |
| `ReportButton` (WP5) | `LessonPage` | WP2 |
| `ReportButton` (WP5) | `SiteFooter` | WP3 |
| `AssignedWork` (WP5) | `HomePage`, `UnitPage` | WP3 |
| `AssignedWork` (WP5) | `ProgressPage` | WP4 |
| `nextStep` (WP3) | Up-next bar | WP2 |
| `nextStep` (WP3) | session summaries and results | WP1 |
| `levelChanges` (WP4) | summaries and results | WP1 |
| `proficientOrHigher` (WP4) | skill grid and unit page | WP3 |

---

### WP1: Assessments & practice loop

**Goal:** students can take a unit test, an exam and a mastery challenge, and practice teaches through retry instead of only revealing the answer.

**Depends on:**
- Phase 0
- the in-flight Ontario sections, marks, levels and bonus question
- WP4's mode rules (spec'd in WP4.2; WP1 develops against the stubs)

**Provides:** the `assessments.ts` functions and the new pages.

**Reuse, don't fork:**
1. Move `QuizPage`'s intro, active and results flow into `src/components/assessment/TimedRunner.tsx`, with props `{ title, eyebrow, instructions, build(): ProblemRef[], timeLimitSec, mode, scope, variant, storageKey, allowPause? }`.
2. `QuizPage` becomes a thin wrapper around it. `UnitTestPage` and `ExamPage` are thin wrappers too.
3. Timer, navigator, flagging, resume (`quizStorage`), the K/U → APP → TH → COM sections, marks and Level results all come along unchanged.

#### WP1.1 Unit test (timed, plus an untimed practice version)

**Where it appears:**
- the unit test card at the bottom of the unit page (WP3)
- the ★ marker in the course skill grid
- the "Up next" step once every ready lesson in the unit has a finished practice set

**Unlock:** none. It is always available (R5). "Up next" only recommends it once the unit's practice sets are done.

**Composition (`buildUnitTest`):**
- If `unit.test` is authored, use it.
- Otherwise derive it:
  - Take one item per skill in the unit's ready lessons, in lesson order.
  - Use the highest difficulty that skill has in its lesson's `quiz.items`, or 2 if it isn't in the quiz.
  - If that gives fewer than **9** items (Khan's minimum), add second items for the lowest-mastery skills, at the other difficulty, until there are 9. The cap is **25**.
  - Fresh seeds every attempt. No two identical stems.
- Order follows the in-flight Ontario sections.

**Time limit:** the authored value, or else round (Σ `estSeconds` × 1.25 ÷ 60) up to the next 5 minutes, clamped to **20–75 min**. Marks are the sum of the in-flight item marks. For today's content:
- Unit 1: 6 skills → 9 questions.
- Unit 2: 13 skills → 13 questions, about 30 min.

**Card copy**, rendered by WP3 from `unitTestBlueprint` (see `img/khan-unit-test-landing.png` for the idea):

| Element | Copy |
|---|---|
| Eyebrow | "Unit 2 test" |
| Title | "Ready for the unit test?" |
| Body | "One question on every skill in this unit, timed like a real test. You'll see your marks and every solution when you hand it in." |
| Meta | "13 questions · 30 min · [40] marks" |
| Partial unit | "Covers the 2 lessons that are ready: The Power Rule, The Quotient Rule." |
| Buttons | "Start unit test" (primary), "Untimed practice version" (ghost) |
| After an attempt | "Best: Level 3 (74%) · Nov 4" and "Retake with new questions" |

**Timed behaviour:**
- Same as the lesson quiz: no feedback until submit, flag for review, navigator, and resume after reload with the clock still running.
- Warnings at 5:00 and 1:00 remaining (`aria-live`).
- Auto-submit at 0:00. Unanswered items count as wrong.

**Untimed practice version:** Jensen's "pre-test review", done better.
- Same items, immediate feedback after each one (`PracticeRunner` in "test-practice" mode).
- Stored as `mode: 'unit-test', variant: 'untimed'`. Mastery follows *practice* rules, so it can't grant Mastered.

**Results (timed):** the in-flight marks and Level 1–4 per category, plus:
- **"Skills"**: one row per skill, e.g. "Power rule with roots: Familiar → Proficient" with an up, down or flat arrow icon (uses `levelChanges`).
- **"Go over these"**: every missed skill with "[play] Watch 3:47" (from the problem's `video.t`) and **"Practice this skill"** (the 4-question skill practice).
- Buttons:
  - "Retake with new questions"
  - "Practice my mistakes (n)", linking to `/review?lessonId=` when there's a single lesson, else `/review`
  - the primary "Up next: …" from `nextStep`

#### WP1.2 Exam practice (course-wide)

**Where it appears:** the "Exam practice" card on the course page and home (WP3).

| Length | Questions | Time | Marks |
|---|---|---|---|
| **Mini exam** | 10 | 45 min | scaled to /40 |
| **Full practice exam** | 20 | 3:00:00 | /100 |

The full exam uses the Phase 0 parts P1–P4 at 25 / 25 / 30 / 20 marks, with category weights of about K/U 30% · APP 30% · TH 20% · COM 20%, as on Jensen's exam.

**Partial content.** Parts with no ready lessons are dropped. Time and questions scale to the ready share of marks, the full exam rounded to 15 min with a minimum of 45 min. The intro says so, e.g.: "This practice exam covers Part 1 (the Unit 1 and 2 lessons that are ready): 25 of 100 marks, 45 minutes. More parts appear as lessons go live."

**Selection (`buildExam`):**
- Questions are spread across parts in proportion to marks.
- Within a part, take skills round-robin across lessons, each at its highest quiz difficulty.
- No skill repeats until every skill in the part has been used. Fresh seeds.

**Intro instructions** (Ontario exam conventions, reworded for the screen):
- "Calculator allowed. Use radian mode for calculus and degree mode for vectors."
- "Work on paper, then type your final answer."
- "Give exact values unless a question asks you to round (3 decimal places)."
- "You can flag questions and come back to them."
- "The timer keeps running if you leave this page."

**Pause (full exam only):**
- "Pause" stops the clock and blurs the questions.
- Results show "Paused 2 times (12 min)". Pauses are stored in `pausedSec`.
- The mini exam can't be paused.

**Results:**
- marks by **part** ("Part 1 · Derivatives & Applications · 18/25"), by category, overall %, Ontario level and time used;
- "Your weakest part: Part 2 — practice these 3 skills" with links;
- a per-question review with full worked solutions and [play] links.

**Mastery:** the same ±1-per-skill rule as quizzes (WP4.2).

#### WP1.3 Mastery challenge

**Format:**
- 6 questions on **3 skills × 2**, interleaved so the same skill never comes twice in a row.
- Both questions on a skill use different seeds: one at the skill's last practiced difficulty, one a level higher (capped at 3).
- Untimed, with immediate feedback. Scoring uses the first attempt.

**Skill selection** (`buildMasteryChallenge`, in priority order, three distinct skills):
1. skills due for spaced review (in-flight `dueSkills`), oldest due first;
2. skills with open misconceptions, with `targetMisconception` set on one of their two questions;
3. Familiar skills, which could reach Proficient;
4. Proficient skills, least recently seen.

**Unlock:** at least 3 skills Familiar or higher **and** at least 1 Proficient or higher (Khan's rule), via `challengeStatus`. There is no hard cooldown, but "Up next" recommends at most one per day.

**Level effect** (WP4.2): 2 of 2 right → up one level, capped at Proficient. 0 of 2 → down one. 1 of 2 → unchanged. A challenge also counts as a spaced-review success for each 2-of-2 skill.

**Copy:**

| State | Copy |
|---|---|
| Card | Title "Mastery challenge". Body: "6 questions on 3 skills you've already practiced. Get both right on a skill to move it up a level." Meta: "6 questions · about 8 min · untimed". Button "Start challenge" |
| Locked | "Unlocks when 3 skills are Familiar and 1 is Proficient. You have 2 Familiar and 0 Proficient." |
| Done today | "Done today: 2 skills up, 1 the same." with a secondary button "Another challenge" |
| Results | the same "Skills" before → after list as the unit test |

#### WP1.4 Practice loop: Try again, then tiered feedback

The feedback panel (`FeedbackPanel.tsx`) is the evidence-based upgrade. Score stays the first attempt, as now.

**First wrong answer**, Tier 1, "locate and fix":
- Headline: "Not quite".
- One line: the misconception label plus its fix in the teacher's words, at most 30 words. Generic mistakes use `genericHint`.
- Buttons: **"Try again"** (primary, focuses the input) and **"Show me how"** (ghost).
- The full solution is *not* expanded yet.

**Second wrong answer, or the same misconception again**, Tier 2, "check it yourself":
- Add one numeric check line, e.g. "Check: put x = 2 into your answer and into the question's f(x). Do the slopes match?"
- Add "[play] Watch this step (3:47)".
- Buttons: "Try again" and "Show me how".

**Third wrong answer, or "Show me how"**, Tier 3: the full worked solution, already built, using the teacher's method.

**Correct on a retry:** "That's it. This one still counts as missed, and we'll bring the skill back in your review."

**After "Show me how":** the secondary button **"Try a similar one"** appends one fresh question on the same skill and difficulty.
- At most 2 per set.
- Labelled "Extra · not scored". It is recorded as an attempt for the mistakes log but excluded from the set score and mastery tally.

**Quizzes, tests and exams are unchanged:** no feedback until they are handed in.

#### WP1.5 Skill practice: 4 questions on one skill

`/practice/:lessonId?skill=<skillId>` runs `buildSkillPractice`: 4 questions at difficulties 1, 2, 2, 3.

**Header copy:** "Power rule with roots · 4 questions · get 3 right to level up, 4 for Proficient".

The bonus-question rule applies, and so do practice mastery rules (WP4.2). The entry points (WP3) are:
- skill-grid squares
- weak spots
- the "Go over these" lists in results

#### WP1.6 Smaller items

| Item | What to build |
|---|---|
| **Summary arrows** (practice, review) | The "By skill" table shows before → after levels, from `levelChanges`. The primary button is `nextStep` ("Up next: Quiz · 20 min, timed"). |
| **Two-failed-sets guard** | When a learner finishes their 2nd practice set on the same lesson today and both scored under 70%, the summary shows: "This one's being stubborn. Rewatch Example 3 (3:47), then come back to it tomorrow." The video link uses the most-missed skill's `video.t`. |
| **Keypad trimming** (`components/math/keyboard.ts`) | For `expression` answers, hide trig, ln and e keys unless `answer.latex` or the prompt uses them. Show only the variables in `vars`. The layout keeps 4 rows at 375 px. |
| **Report placement** | `<ReportButton variant="link">` in the feedback panel footer, labelled "Report a problem with this question". The context is `{ lessonId, skillId, seed, difficulty, partId, responseLatex }`. |

#### WP1 acceptance criteria

**Engine tests (`assessments.test.ts`):**
- Unit 1 → 9 refs and Unit 2 → 13 refs, each skill at least once.
- Same seed → same refs.
- A unit with no ready lessons → `[]`, and its blueprint has `partial: true`, `questions: 0`.

**Exam:**
- Full exam with only Part 1 ready → `minutes` 45, marks 25 shown as "/25".
- No skill repeats until the part's skills are used up.
- Every returned ref generates without throwing (`tryGenerateProblem`).

**Challenge:**
- Exactly 6 refs on 3 distinct skills, 2 each, never the same skill back-to-back.
- Returns `[]` when locked.
- Due skills are chosen before open-misconception skills, and those before Familiar ones.

**Timed unit test:**
- Survives a reload with the remaining time correct to within 2 s.
- Auto-submits at 0:00.
- Results list every skill with before → after levels that match `levelChanges`.

**Practice:**
- A wrong answer shows Tier 1 with no expanded solution.
- A second wrong answer shows the check line and video link.
- "Show me how" shows the full steps.
- Score uses the first attempt.
- "Try a similar one" is capped at 2 and not scored.

**Everywhere:**
- All new pages work at 375 × 667 without horizontal scroll, and every control is at least 44 px.
- Keyboard only: Tab, Enter and arrow keys work in the navigator.
- `prefers-reduced-motion` is respected.
- `npm test` and `npm run build` pass.

---

### WP2: Lesson page, notes & printables

**Goal:** the lesson page is the video **plus** a short written version of the same lesson (rule 3), with Jensen's four printable slots, a transcript and an "Up next" bar.

**Depends on:**
- Phase 0
- the video team's merge (then the §3.4 `VideoPlayer` props)
- `nextStep` (WP3 stub)
- `ReportButton` (WP5 stub)

**Content track:** `notesDoc`, `goals` and `expectations` for First Principles, The Power Rule and The Quotient Rule are written with the teacher, from the video chapters. The existing `notes` stay as the "Key ideas" box.

#### WP2.1 Page layout (mobile order; desktop keeps today's two-column grid with the sticky practice aside)

1. Breadcrumb "MCV4U › Unit 2: Derivative Rules".
2. Eyebrow "Lesson 2.1 · A3.1, A3.2". The codes are tappable and open the "What you'll learn" panel.
3. Title and summary. Then a credit line, "Taught by <teacher name>", once the owner confirms the name.
4. The video (in-flight player), with segmented tabs under it: **Chapters | Transcript**.
5. On phones, a "Pin video" toggle next to the tabs.
6. **Lesson resources** (WP2.3).
7. **What you'll learn**, collapsed by default: the goals as "I can …" bullets, plus the expectation codes with their plain-English text from `src/content/ontario/expectations.ts`.
8. **Key ideas** (existing).
9. **Lesson notes** (WP2.2).
10. The practice, quiz, review and skills cards (existing). On desktop they sit in the aside; on phones they come after the notes.
11. The prev/next pager (existing), plus `<ReportButton>` "Report a mistake in this lesson".
12. The sticky **Up next** bar (WP2.5).

#### WP2.2 Lesson notes (the `notesDoc` renderer, `src/components/lesson/NotesDoc.tsx`)

**Header:**
- "Lesson notes", plus "6 min read · 2 checks". Reading time is words ÷ 200, rounded.
- A **Contents** chip that sticks under the app header on phones. Tapping it opens a sheet listing the section titles with the current one highlighted.

**Section:**
- An H2 plus a **"[play] 2:27"** chip when `chapter` is set. The chip seeks the video and scrolls it into view.
- Each section matches one video chapter, named the same way, e.g. "Example 3: h(x) = 6/x² − 4/x³".

**Worked example:**
- The prompt is always visible.
- A **"Show the solution"** button reveals the steps: try first, as 3B does.
- Steps are a two-column grid on 640 px and wider: maths on the left, the reason in grey on the right in the teacher's words ("Rewrite 6/x² as 6x⁻²", "Power rule on each term").
- On phones the reason sits under each line in 0.875 rem grey.
- The steps end with a boxed answer and "[play] Watch this example (3:47)".

**Rule box:** a bordered callout with a title, e.g. "Newton's quotient". **Remember box:** "Remember:" in bold, then one line.

**Check** (see `img/3b1b-quiz-multiple-choice.png` for the pattern):
- A question with 3–4 radio options. **Check** stays disabled until an option is picked.
- After Check, the chosen option shows its `why` (≤ 30 words), marked correct or "Not quite".
- "Try another option" stays available, and the text below continues regardless.
- The answer is saved locally under `tangent.notes.v1` → `{ [lessonId]: { checks: {blockId: choiceId}, ponder: {blockId: text} } }`. It is not synced and doesn't affect mastery.
- Use 0–2 per lesson.

**Ponder** (see `img/3b1b-pause-and-ponder-notepad.png`): the prompt, then a textarea with our own placeholder: "Think it through first. Notes here stay on this device." Then a **Reveal** button. The text is saved locally.

**Fill-in blank** (`[[tangent]]`):
- On screen it renders as a dotted underline that reveals the word on tap. That is 3B's blurred answer, with no state.
- In print it renders blank or filled (WP2.3).

**Figure:** an image with alt text and caption, plus "[play] from 4:12" when `t` is set. Stills are frames from our own video; the content track grabs them.

**Budget:** 600–1,200 words per lesson. Anything not in the video carries the existing **"Not in the video"** marker.

#### WP2.3 Lesson resources: Jensen's 4 slots, always in this order with these labels

| Slot | Label | Sub-label | Target |
|---|---|---|---|
| 1 | **Notes (blank)** | "Print and fill in while you watch" | `/print/notes/:id?v=blank` |
| 2 | **Notes (filled in)** | "Every blank and example done" | `/print/notes/:id?v=filled` |
| 3 | **Worksheet** | "11 questions · new numbers every print" | `/worksheet/:id` (existing) |
| 4 | **Worksheet solutions** | "Final answers + full worked solutions" | `/worksheet/:id?key=1` |

- On phones the block is a 2 × 2 grid, and a 4-row list on desktop.
- A missing slot shows disabled with "Coming soon", never hidden, so the pattern stays identical across lessons (R5).
- The printer icon carries the label "PDF / print". The browser's print dialog does "Save as PDF", so there are no new dependencies.

**Notes print page** (`NotesPrintPage`, sharing components with `components/print/**`):
- Header box like Jensen's: "L2.1 — The Power Rule | Unit 2 | MCV4U | Tangent", with the goals underneath.
- Rule and Remember boxes.
- Examples: in the blank version, the prompt plus empty lined space of (steps × 2) lines; in the filled version, the steps and reasons in the print accent colour (a dark red that stays legible in greyscale).
- Fill-ins print as `________` or as the answer.
- Checks print as multiple choice, with answers on a final "Answers" strip in the filled version. Ponder prompts print with three blank lines.
- Light theme forced (reuse `useLightPaper`), Letter/A4 with 18 mm margins, `break-inside: avoid` on examples.

**Worksheet** (existing page, ADAPT):
- Add a compact **"Answers"** box: final answers only, like Jensen's (`img/jensen-pdf-worksheet-answer-box.png`). It comes first in the key, followed by the existing full solutions.
- Each solution ends with "Video: 3:47" when the problem has `video.t`.

**Unit print page** (`/print/unit/:unitId`):
- A cover page, "Unit 2 — Derivative Rules · MCV4U · Tangent", with a Jensen-style outline table: Lesson | Learning goals | Curriculum (`img/jensen-pdf-unit-outline.png`).
- Then every ready lesson's notes or worksheets concatenated, with a page break between lessons.
- `kind` = `notes`, `notes-filled`, `workbook` or `workbook-solutions`. Workbook seeds are fixed per unit and shown on the cover ("Set 48213 — reprint the same questions with this link"), so a teacher can give a class identical copies.

#### WP2.4 Transcript

- Parse the lesson's WebVTT captions (`video.captions`) with a small new parser in `src/components/lesson/vtt.ts`. No new dependency.
- Rows read "0:02  text". Join cues into sentences of at most 2 lines.
- The current row is highlighted (`onTimeUpdate`). Clicking a row seeks (`controlRef.seek`).
- **"Follow video"** is on by default. It pauses itself for 5 s after the user scrolls the panel, and only the panel scrolls, never the page.
- A search box ("Search the transcript") filters rows with the match highlighted.
- The panel is 320 px tall on phones and 420 px on desktop. The tab is hidden when there are no captions.

#### WP2.5 Up-next bar, Pin video, share

**Up-next bar:**
- A sticky bottom bar on phones, sitting above the tab bar, using `ActionBar`'s inset logic. On desktop it is inline after the pager.
- Content: `nextStep(progress, course, { lessonId })`, with the label on the left and one primary button on the right.

| State | Label · meta | Button |
|---|---|---|
| video < 90% | "Finish the video · 4 min left" | "Play" (seeks to the resume point) |
| practice not done, or best < 70% | "Up next: Practice · 11 questions · ~20 min" | "Start" |
| quiz not taken | "Up next: Quiz · 20 min, timed" | "Start" |
| lesson done | "Up next: Lesson 2.3 · The Quotient Rule" | "Go" |
| last ready lesson of the unit done | "Up next: Unit 2 test · 13 questions · 30 min" | "Go" |

The bar hides while the video is fullscreen and while the on-screen keyboard is open.

**Pin video:** on phones under 1024 px, the toggle makes the player `position: sticky` under the app header while the notes scroll. It is off by default and remembered in `tangent.lesson.pin`.

**Share:**
- A share icon next to the title calls `navigator.share` with the lesson URL plus `?t=<current second>`, falling back to copying the link.
- Toast: "Link copied — it opens at 3:47".

**Unit contents drawer** (S): a "Lesson 2.1 of 5" chip in the breadcrumb row opens a bottom sheet with the unit's lessons and their status icons.

#### WP2 acceptance criteria

**Transcript:**
- The highlighted line matches playback to within 0.5 s.
- Clicking any line seeks there.
- With captions missing, the tab is hidden and nothing throws.

**Notes:**
- Power Rule notes render all 5 example sections, and each [play] chip seeks to the matching chapter time.
- A check's choice survives a reload.
- No notes text appears in mastery or attempts.

**Resources:**
- The same 4 labels in the same order on every ready lesson.
- Printing the blank and filled notes from Chrome at Letter size gives no clipped maths and no example split across pages.
- The unit workbook prints identical questions for the same seed.

**Up-next bar:** shows the right step for each row of the table above (unit test on fake progress states). It never covers the last line of content at 375 px.

**Everywhere:**
- Works with JavaScript-rendered KaTeX in both themes.
- Print forces light.
- `npm run build` passes.
- No new npm dependencies.

---

### WP3: Course & unit navigation, Up next, search

**Goal:**
- One screen shows the whole course (the skill grid).
- Each unit has a real page.
- There is always exactly one recommended next step.
- Anything can be found by typing.

**Depends on:**
- Phase 0
- WP4 selectors (stubs)
- WP1 `*Blueprint` (stubs)
- WP5 `AssignedWork` (stub)

**Provides:** `nextStep`, `SkillGrid`, `paths`, and the search index.

#### WP3.1 `nextStep` (`src/lib/nextStep.ts`)

`nextStep` is a pure function with unit tests. It always returns exactly one step, or `null` when there are no ready lessons.

**Within a lesson:**
1. the video, if it has one and less than 90% has been watched;
2. practice, if there is no finished set or the best score is under 70%;
3. the quiz, if none has been finished;
4. otherwise the lesson is done.

**Across the course:**
- Start from the most recently touched unfinished lesson, as `continueLesson` does today.
- When every ready lesson in a unit has finished practice, recommend the **unit test** if none has been finished or the best is below Level 3 (< 70%).
- Then move to the next unit.

**On the home page only:** if `challengeStatus.unlocked` holds, at least one skill is due, and no challenge has been done today, the challenge takes precedence: "Mastery challenge · 6 questions · ~8 min".

**`meta` strings** follow WP2.5's table.

#### WP3.2 Course page (`CoursePage.tsx`)

**Header** (existing): replace "Course mastery %" with **"5 of 19 skills Proficient or higher · 26%"**, from `proficientOrHigher`. The primary button is `nextStep`: "Continue: Practice · The Power Rule". New visitors see "Start the course".

**Skill grid** (`src/components/course/SkillGrid.tsx`; see `img/khan-course-page-skill-grid.png`):
- One row per unit, labelled "Unit 2".
- **Squares:**
  - one square per skill in the unit's ready lessons, in lesson order;
  - 16 px on phones, 14 px on desktop, 4 px gaps, wrapping;
  - a 10 px gap between lessons;
  - a small bolt icon after each lesson's squares (lesson quiz) and a star after the unit (unit test);
  - colours from the existing mastery tokens (outline, attempted, familiar, proficient, mastered with a crown).
- **Coming-soon units** show "5 lessons coming soon" in muted text instead of squares.
- **Tapping a square** opens a popover:

  | Line | Content |
  |---|---|
  | 1 | Skill title + level ("Power rule with roots · Familiar") |
  | 2 | "Lesson 2.1 · The Power Rule" |
  | Buttons | "Practice this skill (4 questions)" and "Watch the lesson" |

- **Tapping a bolt or star** shows "Lesson quiz · 9 questions · 20 min" or "Unit 2 test · 13 questions · 30 min" with a "Start" button.
- **Up next:** the unit that contains `nextStep` gets a pale brand background and the label "Up next for you". The next skill's square gets a focus ring.
- **Screen readers:** each square is a button labelled "Power rule with roots: Familiar". The grid is a list per unit.
- **Legend:** the existing `MasteryLegend` gains bolt = "Lesson quiz" and star = "Unit test".

**Cards below the grid:**
- **"Exam practice"**: Mini and Full rows built from `examBlueprint`. Copy: "Mixed questions from the whole course, laid out like the MCV4U final exam (25% of your final mark)." Each row: "Mini exam · 10 questions · 45 min" and "Full practice exam · 20 questions · 3 h · /100", with a "Start" button each. The partial-content note comes from the blueprint.
- **"Mastery challenge"**: locked or unlocked state, from WP1.3's copy.
- **Assigned work:** `<AssignedWork courseId>` renders only if the student has joined a class.

**Units list:** a compact row per unit ("Unit 2 · Derivative Rules · 2 of 5 lessons ready · 5 of 13 skills Proficient") linking to the unit page. This replaces the long accordion: the grid is now the overview. On phones it is a single column with 56 px rows.

**Vectors entry:** above Unit 6, the line "Vectors first at your school? Start Unit 6 →".

#### WP3.3 Unit page (`UnitPage.tsx`, new; see `img/khan-unit-page-lessons-practice.png`, `img/khan-mobile-unit-page.png`)

**Header:**
- Breadcrumb, then H1 "Unit 2: Derivative Rules".
- "13 skills · 5 of 13 Proficient or higher (38%)", then this unit's grid strip.

**"About this unit":** the unit summary, plus a collapsed "Curriculum" list showing each lesson's expectation codes.

**One card per lesson**, coming-soon lessons dimmed:
- **Learn** column:
  - "[play] Video · 11:32", with a thin progress bar under the icon (watch %);
  - "Lesson notes", with a ✓ once the notes were scrolled to the end, which is a local flag;
  - "Print notes".
- **Practice** column, as tiles:
  - "Practice · 11 questions · ~20 min · Best 82%"
  - "Quiz · timed · 20 min · Best Level 3"
- Exactly one tile on the page, the `nextStep` item, gets a top brand border, the label "Up next for you" and a **filled** button. All other tiles use **outline** buttons: "Practice" or "Take quiz".
- On phones, Learn stacks above Practice.

**Unit test card:** WP1.1 copy, from `unitTestBlueprint`.

**"Unit resources":** "Unit notes package", "Unit notes package (filled in)", "Unit workbook", "Unit workbook solutions", "Unit test — untimed practice version". These are Jensen's "Other Unit Materials" (`img/jensen-unit1-other-materials.png`).

`<AssignedWork>` sits at the top when present.

#### WP3.4 Search (`src/lib/search/**`, `SearchPage.tsx`, header button)

**Index:** built at module load from the content registry.
- course, unit and lesson titles and summaries (coming-soon lessons included, with a badge);
- video chapter titles, as "Video moment" results linking to `?t=`;
- `notesDoc` section titles and example prompts;
- skill titles.

**Scoring:**
- Fold case and accents. Normalise "²" to "2".
- Prefix match on tokens, with weights: title 3, chapter 2, other text 1.
- Size budget: under 30 KB. Response time: under 16 ms per keystroke on a mid-range phone.

**UI** (`img/3b1b-search-modal.png` for the pattern):
- A magnifier in the header, and in the mobile header bar since the tab bar stays at 4 items.
- On desktop, "/" opens a full-screen sheet on phones and a modal on desktop.
- Results update on every keystroke and are grouped as **Lessons · Video moments · Skills**, at most 5 per group with "Show all" leading to `/search?q=`.
- Enter opens the first result.
- Empty state: "No matches for 'xyz'. Try 'power rule', 'tangent' or 'cross product'."
- The URL updates to `/search?q=` so searches can be shared.

#### WP3.5 Home, header, footer

**Home (returning visitor)**, top to bottom:
1. the **Continue** card (`nextStep`, label + meta + button);
2. the in-flight Review due chip;
3. the Mastery challenge card, when unlocked;
4. `<AssignedWork>`;
5. the weekly streak chip (from WP4), only when `weeks ≥ 1`.

New visitors see today's hero, unchanged: no streak, no zeros, no prompts (R1).

**Header (desktop):** after the first activity, a compact **"Continue →"** pill shows the `nextStep` label, truncated at 28 characters. It is not shown on phones, where the Home tab already has the Continue card.

**Footer:** "Report a problem" (`<ReportButton variant="link">`), "Settings" and "For teachers" (→ `/teach`).

**Courses page:** unchanged, except the MCV4U card shows "X of Y skills Proficient".

#### WP3 acceptance criteria

**`nextStep` unit tests:**
- A new learner gets Lesson 1.6's video (the first ready lesson).
- After the video, practice; after practice ≥ 70%, the quiz.
- When all of Unit 2's practice is done, the Unit 2 test.
- An unlocked, due challenge wins on home only.
- It never returns two steps.

**Skill grid:** renders 19 squares for today's 3 ready lessons, with 3 bolts and 2 stars (Units 1 and 2). The popover links go to `?skill=` practice. Tap targets are at least 44 px: the popover is opened by row-level hit areas on phones.

**Unit page:** exactly one filled "Up next" button per page. Coming-soon lessons are not clickable and show "Coming soon".

**Search:**
- "power" → The Power Rule first.
- "chain" → The Chain Rule with a "Coming soon" badge.
- "example 3" → video moments with times.
- Clearing the box restores focus.

**Everywhere:**
- No horizontal scroll at 375 px.
- Course, unit and lesson pages each have one H1.
- Lighthouse accessibility ≥ 95 on course and unit pages.

---

### WP4: Progress, mastery rules & motivation

**Goal:**
- Honest, simple numbers ("X of Y").
- The new session modes count correctly.
- A quiet weekly streak.
- An activity log.
- An on-device Settings page.

**Depends on:** Phase 0 and the in-flight spaced review and bonus. **Provides:** the §3.4 selectors.

#### WP4.1 Mastery %

- `proficientOrHigher(scope)` = (Proficient + Mastered) ÷ total skills in ready lessons.
- `courseMastery` and `unitMastery` keep their signature but return `pct` on this rule.
- The `MasteryBar` label reads "5 of 19 skills Proficient or higher", the % sits on the right, and the segments are unchanged.
- The lesson level stays the lowest level across its skills.

#### WP4.2 Mode rules (`mastery.ts` `endSkill`, `applySessionEnd`)

| Mode / variant | Rule per skill at session end |
|---|---|
| `practice` (incl. skill practice, `scope.kind === 'skill'`) | Unchanged: < 70% Attempted, 70–99% at least Familiar, 100% with ≥ 2 questions at least Proficient. Bonus applies. Never grants Mastered, never lowers a level. |
| `quiz`, `unit-test` timed, `exam` (mini or full) | All right → +1 (Proficient → Mastered allowed). All wrong → −1 (floor Attempted). Split → same. Unanswered = wrong. Only finished or timed-out sessions count. Spaced-review stages as the in-flight quiz rule. |
| `unit-test` untimed | Same as practice. |
| `challenge` | 2/2 → +1, capped at Proficient. 0/2 → −1 (floor Attempted). 1/2 → same. A 2/2 counts as a successful spaced review. |
| `review` | Unchanged (in flight). |

**Also:**
- **`firstProficientAt`:** set the first time a skill reaches Proficient or higher. `recomputeSkills` must set it deterministically during replay, so merge and sync stay consistent.
- **Misconception clearing** (report): a targeted misconception moves from open to fixed only after **first-try correct answers in 2 different sessions**. The mistake card shows "Fixed 1 of 2 — one more correct try in another session clears it."
- **Robustness:** merge and sync must keep sessions with unknown modes (from a newer client) and ignore them in mastery, rather than dropping them. Unit test this.

#### WP4.3 Weekly streak and optional weekly goal

**Weekly streak:**
- A week runs Monday 00:00 to Sunday 23:59 in the device's local time.
- A week **counts** if at least one skill moved **up** a level in it, by any mode. Effort alone (watching, a wrong-only set) doesn't count. That matches Khan's mastery-based streak, with review counting as progress.
- `weeklyStreak` returns `{ weeks, best, thisWeekDone, weekEndsAt }`. The current week doesn't break the streak until it ends.

**Display:**
- A chip, "3-week streak", with the flame icon in marigold.
- It appears on home and Progress **only once weeks ≥ 1**. It is never in the header.
- Popover lines:
  - "Move any skill up a level each week (Monday to Sunday) to keep it going."
  - "This week: done" **or** "This week: not yet · ends Sunday 11:59 pm"
  - "Best: 6 weeks"
- No red warnings, no modal when it breaks (it quietly shows 0 and "Best: 6 weeks"), no notifications.

**Weekly goal** (Settings, **Off by default**):
- Choices: "Move 1 / 2 / 3 / 5 skills up a level each week".
- When on, a small ring "1 of 2 this week" shows next to the streak chip.

**Progress page:** replace the "Day streak" stat card with the weekly streak. The activity calendar stays.

#### WP4.4 Activity log (Progress → tab "Activity")

**Tabs on the Progress page:** **Overview · Activity · Mistakes**. The tab is remembered locally.

**Filters:**

| Filter | Options |
|---|---|
| Date | Today · This week (default) · Last 30 days · All time |
| Type | All · Practice · Quizzes · Unit tests · Exams · Challenges · Review · Videos |

**Totals** for the range: "42 practice minutes · 75 total learning minutes" (total = practice + quiz + video watch time).

**Rows** (`activityLog`), newest first:

| Field | Example |
|---|---|
| Type icon + title | "Practice · 2.1 The Power Rule" |
| Date | "Wed Nov 4, 5:07 pm" |
| Score | "9/11", or "[16/20] · Level 4" |
| Levels | "2 up · 1 same"; expanding the row shows each skill's before → after from `levelChanges` |
| Time | "14 min" |

- Videos appear as "Watched 6 min of 2.1 The Power Rule" when ≥ 1 min was watched that day.
- On phones a row is a two-line card. Updates are instant, with no lag (local data).
- Empty state: "Nothing in this range yet. Practice and quizzes show up here as soon as you finish them."

#### WP4.5 Settings page (`/settings`, no account needed)

Footer copy: "Settings are saved on this device."

| Section | Controls (stored keys) |
|---|---|
| **Video** | Captions on by default (`tangent.video.captions`) · Default speed 0.75× / 1× / 1.25× / 1.5× / 1.75× / 2× (`videoRate`) · Video quality Auto / Data saver (SD) (`videoQuality`, from the in-flight SD/HD keys) |
| **Display** | Theme: System / Light / Dark (the existing `theme.ts`) · Reduce motion: Match my device / Always (adds `data-reduce-motion` on `<html>`; WP3 adds the CSS token) |
| **Practice** | On-screen math keyboard: Automatic / Always / Never |
| **Goal** | Weekly goal: Off / 1 / 2 / 3 / 5 |
| **Your data** | "Download my progress (.json)" (existing export) · **"Import progress (.json)"**, which merges with `mergeProgress` and shows "Imported 214 answers and 12 sessions" · "Reset all progress" (existing, confirm dialog: "This deletes everything saved on this device. It can't be undone.") |
| **Account** (signed in) | "Signed in as priya_k" · **"Change password"** (current + new, at least 6 characters, calls WP5's endpoint) · "Sign out" · **"Delete my account"** (password confirm; deletes the server copy; local progress stays: "Your progress stays on this device.") |
| **Account** (signed out) | "Save your progress across devices: create a username and password. No email needed." → the existing AccountDialog |

The `AccountMenu` gains a "Settings" item.

#### WP4 acceptance criteria

**Mastery tests:**
- Each mode follows the WP4.2 table exactly, including challenge capped at Proficient and untimed unit tests following practice rules.
- `firstProficientAt` is stable under `recomputeSkills` and under merging two devices.

**Weekly streak tests:**
- Passes Sunday 23:59:59 → Monday 00:00 boundaries and a DST change (Nov 1, 2026).
- A week with only wrong answers doesn't count.
- The current, not-yet-done week doesn't reset the streak.

**Interface:**
- Mastery % on the course header, unit page and Progress all read "X of Y skills Proficient or higher" and agree with each other.
- The Activity tab shows a finished unit test with its before → after skills. Opening a page without answering adds nothing.
- Import of an exported file into a fresh browser reproduces the same levels.
- Import of a file from another device merges without duplicates.

**Settings:** every setting survives a reload, and every control works signed out.

---

### WP5: Teacher classes & Report a mistake

**Goal:**
- Anyone can report a mistake anonymously.
- A teacher can see a class's progress **without any student creating an account** (R1, R2).

**Depends on:**
- Phase 0
- the in-flight CSP (new endpoints are same-origin, so no CSP change)
- WP4's change-password and delete-account callers, which go through WP4's `src/lib/api.ts` and use WP5's endpoints

#### WP5.1 Report a mistake (`components/feedback/**`, `src/lib/reports.ts`, server)

**Entry points** (placed by the page owners):
- "Report a problem with this question" (feedback panel)
- "Report a mistake in this lesson" (lesson page)
- "Report a problem" (footer)

**Dialog:**
- Title: "Report a problem".
- **"What's wrong?"** (radio buttons): "The answer or solution is wrong" · "The question is unclear" · "Something in the video or notes" · "The site isn't working" · "Something else".
- **"Tell us more"** (required, 10–1,000 characters). Placeholder: "What did you expect? For example: 'Step 3 should be −12x⁻³.'"
- **"How can we reply? (optional)"**. Hint: "Leave blank to stay anonymous."
- **Context line**, shown to the user: "We'll include: Lesson 2.1, question 48213, your answer −12x^{-4}". Checkbox "Include my answer", on by default.
- Buttons: "Send" and "Cancel".

**Sending:**
- On send, the toast reads "Thanks — we read every report."
- An unsent draft is kept in `tangent.report.draft`.
- Offline, the report is queued in `tangent.report.queue` and sent on the next `online` event.

**Server** (`POST /api/reports`):
- No auth. Body ≤ 4 KB.
- Fields: `{ kind, message, contact?, page, lessonId?, skillId?, seed?, difficulty?, partId?, response? }`.
- Rate limit: 5 per 10 min per IP, kept in memory only. No IP address is stored.
- A new SQLite table, `reports`.
- `npm run reports` (a script in `server/`) prints the latest 50 for the team. There is no admin web UI in v1.

#### WP5.2 Teacher classes

**Teacher side:**
- A teacher is any Tangent account: the same username + password, nothing else.
- `/teach`, signed out, explains: "Students don't need an account. They join with your class code, choose the name you'll see, and can stop sharing any time." It has "Create a teacher account" and "Sign in" buttons (the existing dialog).
- Signed in, the teacher can **create a class**:
  - inputs: name (e.g. "Period 2 Calculus") and course (MCV4U);
  - the class gets a 6-character code from `[A-HJ-NP-Z2-9]` (e.g. "K7QM4P") and the link `/join/K7QM4P`;
  - the code can be regenerated, and the class can be locked ("No new students").

**Student join:**
- Students reach it from `/join/K7QM4P`, from `/join` (the code field, labelled "Class code"), or from Progress → "Share with a teacher".
- **No account is needed.** The join screen shows:

| Element | Copy |
|---|---|
| Heading | "Share your progress with your teacher" |
| Class line | "Class: Period 2 Calculus · Teacher: mskhan" |
| Name field | "Your name in this class", 2–40 characters. Hint: "Your teacher sees this. Use the name they know you by." |
| Teacher will see | "your name above; your level on each skill; your scores on quizzes, unit tests, exams and assigned practice (with your answers on assigned work); how much of each lesson video you've watched; when you were last active." |
| Teacher won't see | "anything else you've answered, your notes, or your account (if you have one)." |
| Buttons | "Share my progress" (primary), "Not now" |
| After joining | "Sharing with Period 2 Calculus. You can stop any time in My progress." |

**How sharing works:**
- The server returns `{ memberId, secret }` (a 32-byte random secret), stored in `tangent.classes.v1`.
- If the student is signed in, membership is also saved to their account, so it follows them to other devices. Signed out, they see the note: "Sharing from this device only. Create an account to share from all your devices."

**The snapshot** is built client-side by `src/lib/classes.ts` from a **whitelist**:
- `skills[]`: id, level, `firstProficientAt`
- `sessions[]`: mode, lesson or unit, finishedAt, score, marks by category, level, time
- for assigned items only, per-question `{ correct, misconceptionId, responseLatex }`
- `videos[]`: lesson id and %
- `lastActive`

It is sent with `PUT /api/classes/:code/members/:memberId` (secret in a header) 10 s after a qualifying change, and on window focus. Snapshots are ≤ 64 KB.

**Stop sharing:** My progress → "Sharing with Period 2 Calculus · Stop sharing". This sends `DELETE`; the server deletes the membership and snapshot immediately, and the local key is removed.

**Teacher class page** (`/teach/:classId`), tabs **Students · Skills · Assignments**:

**Students tab:**
- A table: Name · Last active · Course ("8 of 19 Proficient") · unit squares · Latest test (Level).
- Tapping a row opens the student's skill grid and session list.
- "Remove from class" deletes that student's snapshot.

**Skills tab:**
- A heat grid of skills (rows) × students (columns), using level squares.
- Above it, **"Most common mistakes this week"**: misconception labels with counts, e.g. "Forgot to subtract 1 from a negative power — 9 students". Tapping one lists the students.
- This is the most useful view, and it exists because our feedback is misconception-tagged.

**Assignments tab:**
- **"New assignment"**: pick one of lesson practice, lesson quiz, unit test or mini exam.
- **Due**: date + time, defaulting to the coming Friday at 11:59 pm.
- **"Same questions for everyone"**: on by default for tests. It fixes the seed so questions can be compared.

**Where assignments show up:**
- **For students:** `<AssignedWork>` on home, the unit page and Progress, refreshed on load and focus: "Assigned by mskhan · Unit 2 test · due Fri Nov 13" with a "Start" button. Done items show ✓ and the date.
- **For the teacher:** per-assignment results are a grid of students × Q1…Qn (✓ / ✗ / –), with First score · Best score · Attempts.
  - Tapping a column header shows the question, the correct answer and the distribution of wrong answers and misconceptions.
  - **"Download CSV"**.

**Server** (new tables `classes`, `class_members`, `snapshots`, `assignments`):

| Method and path | Purpose |
|---|---|
| `POST /api/classes` (auth) | Create a class |
| `GET /api/classes` (auth) | List the teacher's classes |
| `GET /api/classes/:code/public` | Class name + teacher username, for the join screen |
| `POST /api/classes/:code/members` | Join: `{ displayName }` → `{ memberId, secret }`. Rate limit 10 per 10 min per IP. Cap 60 members |
| `PUT/DELETE /api/classes/:code/members/:id` | Update or remove a snapshot (secret) |
| `GET /api/classes/:id/roster` (teacher auth) | Roster for the teacher |
| `POST /api/classes/:id/assignments` (teacher auth) | Create an assignment |
| `GET /api/classes/:code/assignments` (member secret) | Assignments for students |
| `DELETE /api/classes/:id` | Deletes the class and all snapshots |

Members inactive for 13 months are auto-deleted.

**Account endpoints for WP4:**
- `POST /api/auth/password { current, next }`
- `DELETE /api/account { password }`, which also deletes the account's server progress and its class memberships

#### WP5 acceptance criteria

**Reports:**
- A report can be sent while signed out, and the request has no email field unless one was typed.
- A 6th report within 10 min gets 429 and the UI says "Too many reports — try again in a few minutes."
- An offline report is sent automatically when the connection returns.

**Classes:**
- A student joins with **no account** and the teacher sees them within 15 s of their next finished session.
- The snapshot contains **only** whitelisted fields; a server test rejects anything else.
- "Stop sharing" removes the student from the roster immediately.
- A teacher can't read a class they don't own (403).
- Wrong or expired codes give "We couldn't find that class code. Check it with your teacher."
- The CSV opens correctly in Excel and Google Sheets.

**Everywhere:**
- No email address is requested anywhere in the student or teacher flows (R2).
- All new server routes have tests in `server/app.test.ts`, and `npm test` passes.

---

## 5. Sequencing & integration

| Step | Who | Length | Output |
|---|---|---|---|
| 0 | in-flight team | — | Merges the video, Ontario quiz, bonus, spaced-review, checker and CSP work |
| 1 | Lead | ~1 day | Phase 0: contracts, `mcv4u.exam`, routes, `paths`, stubs with the exact signatures, export lines in `api.ts` |
| 2 | WP1–WP5 | 1–2 weeks, in parallel | Each package develops against the other packages' stubs. Stubs return empty data, so pages render |
| 2′ | Content track | in parallel | Writes `notesDoc`, `goals` and `expectations` for the 3 ready lessons with the teacher; grabs figure stills; checks every [play] time against a frame grab, as the callouts were checked |
| 3 | Lead | 1–2 days | Placements (§4.0); end-to-end walk-throughs at 375 × 667 and 1280 × 800 in both themes (§5.1) |

### 5.1 End-to-end walk-throughs

1. A new visitor on home sees no streak, no zeros and no prompts.
2. They watch 2.1, then practice, then hit "Up next: Quiz".
3. They finish the Unit 2 lessons, then "Up next: Unit 2 test" → results show skills levelling up.
4. They take the mini exam with only Part 1 ready → the partial note shows → results by part.
5. They unlock and take a mastery challenge → levels change, capped at Proficient.
6. They print blank notes and the unit workbook.
7. They search "quotient".
8. They report a mistake while signed out.
9. A teacher creates a class, a student joins signed out, and the teacher sees the student's unit test on the grid; the student stops sharing and disappears from the roster.
10. They change their password, then delete their account.

**Order inside packages if time is short:**
- WP1: unit test → exam → challenge → tiers → skill practice.
- WP2: resources + printables → notes → transcript → Up-next bar.
- WP3: `nextStep` → unit page → grid → search.
- WP4: mode rules → mastery % → streak → activity → settings.
- WP5: reports → classes → assignments.

---

## 6. SKIP list (with reasons)

| Skipped | Seen on | Reason |
|---|---|---|
| Sign-up banners, "Create a free account as a…" hero, 4-step levels tour, onboarding "Personalize" modal | KA | **R1**: nothing stands between a student and the lesson. Khan stacks four layers on a first visit (`img/khan-loggedout-first-visit-banners.png`). |
| Cookie banner | KA, 3B | We set no non-essential cookies or trackers, so we don't need one. Adding analytics later would need a banner, so we don't add them. **Owner request, Nov 17:** the owner asked for analytics. They were built as anonymous counts with no cookie and no ID (so still no banner), with a Privacy page (`/privacy`) and a Settings switch that turns counting off. See `docs/ANALYTICS.md`. |
| Any email: verification, password reset by email, streak emails, assignment emails, newsletters, marketing toggles | KA, JM, 3B | **R2**. Nudges stay in-app (Review due, the weekly streak popover). |
| 2FA, Google/Apple/Microsoft/Facebook sign-in, birthdate, language, roles, homepage picker, public profile, bio, username URL | KA | **R2**: the account is a username + password and nothing more. |
| Energy points, mastery-point numbers on cards (720, 2,500), triangular levels, badges, avatars and their unlocks, showcase, gems, class rewards | KA | **R5**. Too many currencies; Khan's own explorers found them confusing. Mastery "X of Y" plus a weekly streak is enough. |
| Daily streak, header streak bar on every page, "0 week streak" for new users, notifications panel | KA | It's annoying and causes guilt. We use a weekly, mastery-based streak shown only after the first success. |
| Discussions, Q&A, votes, flags, tips & thanks | KA | Needs moderation, involves minors, goes stale, and Khan gates it behind a verified email. We use Report a mistake instead. |
| Khanmigo / AI tutor | KA | Paid on Khan, and generic AI help can contradict **R3**, our teacher's method. Revisit only if it is constrained to our worked steps and disabled on assessments. |
| Ads, Donate / Patreon / supporter lists, merch, talent fair, social-follow bands, podcast | KA, 3B, JM | **R5**, and no tracking. |
| Contact forms requiring first name, last name and email | JM, 3B | **R2**. Replaced by the anonymous Report a mistake. |
| Logging page visits as activity; a 10-minute progress delay | KA | Inflates history with non-attempts. We log real attempts only, instantly. |
| Answer-revealing or penalised hints; "course challenge can't be retaken" | KA | Students learn to avoid help. Tiered feedback plus retakes everywhere instead. |
| Scratchpad overlay and pop-up calculator | KA | **R4**: finger-drawing on a phone is poor. On the exam students use paper and their own calculator, so we match that. |
| Explore mega-menu, multi-course onboarding, "Get ready for 3rd grade…" catalogue | KA | One course for now (**R5**). A "Get ready for MCV4U" unit is in the backlog. |
| YouTube-branded player chrome, "Watch on YouTube", MS Teams share | KA | Keeps students on Tangent. The self-hosted player is already built. |
| Copying 3Blue1Brown or Jensen text, figures, PDFs or videos; embedding other teachers' videos in lessons or solutions | 3B, JM | Licensing (3B allows clips under 60 s with attribution; Jensen's materials are his own) and **R3**: one teacher, one method, one voice. |
| Ministry advice to "use the product rule instead of the quotient rule" | Rpt | Clashes with **R3**. The video teaches the quotient rule, and both Ontario textbooks do too. |
| Joke distractors in graded questions; a mascot | 3B | They add noise to mastery data, and the design brief says "not childish". |
| Format badges and filters on lesson lists ("Read", "Interact") | 3B | Every Tangent lesson has the same slots, so badges are noise (**R5**). |
| Footnote popovers | 3B | The in-flight correction pop-ups and the "Not in the video" marker cover it. |
| Serif reading font | 3B | The design system (Bricolage + Figtree) is already set. Comfortable reading comes from line length (65–70 characters) and 1.7 line height instead. |
| Confidence rating before Check | Rpt | Untested and adds a tap to every question. |
| Google Classroom / Clever import, teacher-created student accounts, student password resets by teachers, "Teachers have access to all of your data" | KA | **R1, R2**. Our class sharing is opt-in, scoped to a whitelist, and can be revoked. |
| 46-video embed page, chalkboard-photo cards, "Click Here" buttons, decorative bands, announcement bar | JM | **R4, R5**: slow and long on phones. |

---

## 7. Backlog (Phase 2, not in the five packages)

| Item | Why later | Size |
|---|---|---|
| Structured practice with fading scaffolds (4 guided steps → 1 → none), e.g. first-principles and tangent-line items | Needs generator support (`opts.scaffold`) per skill | L |
| Curve-sketching 8-step structured answer, each box graded separately (Jensen exam Q10 template) | Unit 4 content doesn't exist yet | L |
| "Get ready for MCV4U" unit: exponent laws, expanding, factoring, rationalizing, trig values | About 40% of calculus errors are algebra slips (report). Content-heavy | L |
| Interactive widgets: secant → tangent slider (h → 0) first, then 3-D vectors and the cross product | Valuable but not exam-critical | M–L |
| Secondary videos ("Proof · 7 min", "Quick recap · 10 min") as chips under the main video | Needs those videos to be recorded | S |
| Lesson-link preview cards for prerequisites | Nice to have | S |

---

## 8. Open questions for the owner

1. **Mastered only under timed conditions.** The plan caps mastery challenges at Proficient, so only quizzes, unit tests and exams reach Mastered. Khan lets challenges reach Mastered. Keep our stricter rule?
2. **Teacher snapshots on our server.** This stores opt-in data about minors: a display name, skill levels and scores. The plan keeps it for 13 months of inactivity, or until the student stops sharing or the class is deleted. Is that retention acceptable, and do we need a school-board privacy note?
3. **Full exam pause.** The plan allows pausing the 3-hour exam and reports the paused time; the real exam has no pause. Keep it, or make the full exam strict?
4. **Credit line.** Show "Taught by the teacher" (or another name) on every lesson, as 3B credits its authors?
5. **Forgotten passwords.** With no email, a forgotten password means a lost account (local progress survives). Accept this, or show a one-time recovery code at sign-up?
6. **Unit-test pass bar for "Up next".** The plan treats Level 3 (70%) as "done" before moving on to the next unit. Is that the right standard?
