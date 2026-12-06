# Analytics: what is counted, where it comes from, and how long it is kept

The admin dashboard has an **Analytics** page (`https://stayonthetangent.ca/admin#/analytics`, from "Admin dashboard" in the account menu). It shows how many people use the site and what they do: visitors now, today, this week and this month, every lesson's video watch-through, practice sets question by question, answers and the most common mistakes, Review, unit tests and the exam, accounts, and the site's own health. Its tabs are Overview, Lessons (with a page per lesson), Tests, Accounts and Site. There is no Skills tab: skills, mastery levels and the mastery challenge were taken off the site at the owner's request (Nov 28, live with the redesign on Nov 30), and an old link to the Skills tab opens the Overview. This document lists every figure, where it comes from, what "browsers" means, which figures are hidden when they are small, and how long anything is kept.

The standing note at the top of the page says it in one line: *Counts are browsers, not people. Nothing here identifies a student. Turn off counting on your own devices in Settings.*

## 1. Three sources

Every figure comes from one of three places. The tables below tag each one.

| Tag | Source | What it is | Code |
|---|---|---|---|
| **E** | Anonymous counts | Tuples `[metric, key, bucket, n]` sent by browsers to `POST /api/stats`, added up per Eastern day in `stats_daily` and for all time in `stats_total`. | `src/lib/stats/` (sending), `server/stats.ts`, `server/statsStore.ts` (storing), contract in `src/lib/stats/contract.ts` |
| **F** | Account facts | A small summary of each account's saved progress (`account_facts`, one row per account, keyed by user id only), built when progress is saved and by an hourly backfill. | `server/accountFacts.ts` |
| **S** | Server tables and counters | The `users`, `sessions`, `progress` and `lesson_jobs` tables, the sign-up and sign-in counters, and the server process itself. | `server/adminAnalytics.ts` |

The report is built by `server/adminAnalytics.ts` and drawn by `src/admin/analytics/` (`model.ts` turns the report into each tab's figures, `charts.tsx` draws them).

### What "browsers" means (E)

- **No identifier is ever sent or stored.** There is no cookie, no ID, no device id and no stored IP address. A count names only a lesson, unit, course, skill or mistake id, a page kind, a device class or an arrival class. It never carries a name, a username, an answer, notes or any typed text.
- **"Unique" means unique browsers.** A browser remembers what it already counted (once-only marks in its own `localStorage`, `tangent.stats.v1`), so "opened this lesson" is sent once per browser, "visited today" once per browser per Eastern day, and so on.
- **So counts are approximate.** One person on a phone and a laptop counts twice. A private window, or cleared site data, counts again. Ad blockers, Global Privacy Control, Do Not Track and the Settings switch ("Count this browser in Tangent's anonymous totals") send nothing, so they undercount. The admins' own browsing is counted unless they turn the switch off on their devices.
- **Once-per-browser figures over a date range read "first reached in these dates".** A browser that opened a lesson last month and again today is counted last month only.
- **Reach figures never rise.** Reach metrics (`video.reach`, `practice.reach` and the like) go up one step at a time, and a browser that skips a step also sends the steps it skipped. The dashboard also takes "at least this far" as the largest count at or after each step, so a curve never rises even if a step was missed.

### Account holders (F)

- Account facts hold no username, answers, notes or typed text: only counts, how much of each video was played, best score bands, mastery levels, mistake ids with how often they were made, and the Eastern days with activity (the newest 120).
- Figures from facts are **exact** and cover **everything an account has done**, not only the dates chosen (except the per-day figures, which use the activity days).
- **Admins are left out.** Every account whose username is on the admin list (`ADMIN_USERNAMES`), made before or after the name was listed, is left out of every account figure (S and F). The Accounts tab says how many were left out.
- Facts are built at most once per account every 5 minutes when progress is saved. A save skipped by that limit (the last saves of a study session, usually) is built from the saved progress 5 minutes later.
- A backfill (a minute after the server starts, then hourly) builds facts that are missing or older than the saved progress: up to 500 accounts per pass, reading 20 ids at a time and rebuilding one account at a time, so only one parsed progress state is in memory. When 500 isn't enough (the first deploy with many accounts), the next pass follows 5 minutes later. Until an account catches up, the dashboard says "Some accounts saved progress since their figures were last built" (`learners.partial`).

## 2. Small numbers are hidden

Score, level and mastery **spreads** with a small group in them are hidden (`MIN_CELL = 5` in the contract). Activity counts (how many started, finished, watched, handed in) stay exact.

**The rule** (`suppressCells` in `server/adminAnalytics.ts`, `suppress` in `src/admin/analytics/chartMath.ts`): when any cell of a spread holds 1 to 4, **the whole spread is hidden**, every cell. A spread is shown only when each cell is 0 or at least 5. A spread of all zeros shows as zeros (nothing to hide).

Hiding only the small cells is not enough. The total sits next to the spread ("Finished 12", "Handed in", the number of accounts), and hidden cells are never 0, so two hidden cells next to a shown 10 and "Finished 12" are each exactly 1. Hiding the whole spread leaves nothing to subtract from.

**Where it is applied: on the server, before anything is sent.**

- **Account spreads** (each account's best practice band, timed test and exam bands, mastery levels per skill) are all null when hidden.
- **Anonymous spreads** are hidden per metric and key, in the range's counts (`rows`) and in the all-time counts (`totals`). The metrics are every one whose buckets are score bands or levels: `practice.done`, `skill.done`, `review.done`, `challenge.done`, `utest.done`, `test.done`, `exam.done`, `test.cat`, `exam.cat`, `exam.part` and `mastery` (`SPREAD_METRICS`). A hidden spread is sent as one row `[metric, key, -1, n]` (`hideSmallSpreads`, bucket `HIDDEN_BUCKET`) in place of its bands. `n` is how many were counted in it (hand-ins, finished sets), an activity count like the others. For `mastery` it is 0, because adding up the levels one browser passed would give its level away.
- **The series route** refuses these metrics (`400 invalid_metric`), because a spread day by day would undo the hiding.

The dashboard (`model.ts`) draws a `-1` row as hidden, and applies the same rule again to whatever it receives. Levels are added up from the bands, so a hidden spread hides its levels too. A spread summed over keys (the scores of every review together: each lesson's review and the mixed one) shows only when every key's own spread shows: with one key hidden, the sum and the other keys would give it back. A hidden spread reads "Hidden" on the page.

**What this does not stop.** Be honest with anyone who asks:

- **Comparing reports narrows things down.** Two reports differ by what was counted between them, and that difference is not hidden: two overlapping date ranges, a date range against the all-time counts, or the same report before and after a Refresh (account figures are rebuilt within minutes of a save). If both reports show a spread, the change between them can be a single student's band.
- **Activity counts are exact.** Started, handed in, the answered share at hand-in, first tries right or wrong per skill and mode, and which known mistakes were made are not hidden. Someone who knows who used the site on a given day can learn something about that person from them.

So the dashboard is for the admins only (the accounts on `ADMIN_USERNAMES`; since Nov 28 only the owner's). The hiding keeps small groups off the screen in normal use; it does not stop someone who sets out to work out one student's marks.

## 3. How long anything is kept

| What | Where | Kept |
|---|---|---|
| Daily counts | `stats_daily` | 400 days (`RETENTION_DAYS`), purged hourly |
| Running totals | `stats_total` | For as long as the site runs (no daily detail) |
| "On the site now" beats | Server memory | 15 minutes, never written to disk |
| Counts waiting to be written | Server memory | Up to 60 s (written every minute, when the buffer is full, and at shutdown) |
| Account facts | `account_facts` | While the account exists; deleted with the account (`ON DELETE CASCADE`) |
| A built report | Server memory | 60 s, at most 8 date ranges and 8 MB in all (a report over 4 MB isn't kept) |
| What a browser already counted | That browser's `localStorage` | Until the browser's site data is cleared, or Reset in Settings |
| This tab's last beat time | That tab's `sessionStorage` (`tangent.stats.beat`) | From the moment a page leaves until the next page in the tab reads it, or the tab closes; never sent |

An account its owner deletes from the site (`POST /api/auth/delete-account`) leaves the account-holder figures (S and F) at the next rebuild of the report (within 60 s, the cache); the anonymous counts it sent stay, since nothing ties them to it.

Counts and reports are never written to the server log. The database (with these tables) is backed up nightly like the rest (`server/README.md`).

## 4. The admin API

All three routes sit behind the admin gate (`server/admin.ts`): 404 when no admin is listed, 403 for a cross-site request or a non-admin account, 401 signed out.

| Route | Answers |
|---|---|
| `GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD` | The `AnalyticsReport` (contract) for Eastern days `from` to `to`, inclusive. Default the last 30 days; `to` alone means the 30 days ending then; at most 400 days. Anything else is `400 invalid_range`. Cached 60 s per range (header `X-Report-Cache: hit` or `miss`). `&fresh=1` (the dashboard's Refresh) builds it again, at most once every 10 s; sooner, it answers from the cache. |
| `GET /api/admin/analytics/live` | `LiveReport`: tabs open in the last 2 minutes, by page kind, a 15-minute strip, and `startedAt`, when this server began counting beats (they live in memory, so the strip's minutes before it are zeros that only mean nothing was counted yet; missing from an API older than the field). Never cached. |
| `GET /api/admin/analytics/series?metric=&key=&from=&to=` | One metric and key per day: `{ days, buckets: { <bucket>: number[] } }`. `400 invalid_metric` (also for every score and mastery metric, section 2), `invalid_key` or `invalid_range`. Used for "Studying it each day" (`lesson.day`) and "Signed-in browsers per day" (`visit.acct`). |

Building a report first writes any counts still in memory, so it is up to the minute. All days are Eastern days (daylight saving included); the dashboard always says "Eastern time" and never names a city.

Every report carries the range's counts and the all-time counts, with small score and mastery spreads hidden (section 2). Normal use stays far below 50,000 rows; above that the server logs one warning (no counts or ids in it), because unexpected keys may be getting past the new-key cap in `server/stats.ts`.

The account-holder figures hold at most 5,000 ids of each kind (lessons, units, courses, skills, mistakes; `LEARNER_MAX_KEYS`), read from the oldest accounts first. The course has far fewer, so this only matters when accounts save made-up ids; then the report stops growing with every junk account. In the worst case (every kind full, with ids at the 120-character limit) it comes to about 5 MB. A report over 4 MB is not cached (section 3), so a flooded report is built again on every load; memory stays bounded. The first time anything is left out, the server logs one warning with how many entries of each kind (no ids).

## 5. The dashboard

**Filters** (one row above every tab, kept in the address so a view can be bookmarked):

- Date range: Today, 7 days, 30 days (default), 90 days, School year (from Sep 1), All (the 400 days kept) and Custom. Presets stay rolling: a bookmarked "7 days" is always the last 7.
- Unit, and a lesson to open.
- On the Lessons, lesson and Tests tabs: "Everyone (anonymous counts)" or "Account holders (exact)".
- "Updated N min ago · Refresh". The time is when the server built the figures (a cached report can be up to a minute old); Refresh asks for a new build. While a new range loads, the old figures stay on screen, dimmed.

Addresses use slugs, never ids: `#/analytics/lesson/power-rule?range=7d&unit=derivatives&source=accounts`.

**Charts** are drawn by hand (no chart library): line charts with a crosshair tooltip (also by arrow keys), bars, a funnel, column histograms and reach curves. Every chart has "Show as table". Colours come from the site's tokens, so dark mode follows.

**Unknown ids.** Lessons are grouped by the unit that lists them in the bundled course, never by parsing ids (power-rule's id says `u2`, but it sits in Unit 1). A lesson or unit counted but not in the course bundled into the dashboard (published after the site build this dashboard came from) is listed last under "Not in this dashboard build", by the last part of its id. Reloading a tab opened before the last site publish gives it its title; if it still shows, publish the site.

**Mistake labels** come from the bundled question generators (a problem generated with that mistake as its target carries the label), or the id in words when a generator no longer makes it. A label is the generators' content markdown, with `$...$` maths: the Lessons tab and a lesson's page draw it the way students see it (KaTeX, also in "Show as table"; `MistakeLabel` in `LessonDetail.tsx`), with the label as plain text with readable maths as its tooltip ("Wrote (x+h)² as x² + h²", `mathTextToPlain` in `src/admin/mathPlain.ts`), because a long label is cut short. Screen readers hear it in words (`MathText`'s `spoken`), also as the "Show as table" row header, since Chrome leaves KaTeX's MathML out of a name built from content. The label's wrapper is positioned (`relative`), so those `sr-only` words are clipped by the bar's cut-short cell and never widen a 320 to 360 px page.

**Question generators are never shown.** Answers and mistakes are counted by question generator (the contract's `skill` keys), but the dashboard adds them up by the lesson each generator belongs to, by mode, or for the whole site (`model.ts`).

## 6. Every figure

### Overview

| Figure | How it is computed | Source |
|---|---|---|
| On the site now | `beat`, sent every 120 s while a tab is visible and at most once in any 2 minutes per tab, even across reloads and full page loads in it, naming the page kind only. A page that leaves hands the tab's last beat time to the next page in the tab through the tab's own `sessionStorage` (`tangent.stats.beat`, never sent), and that page beats only once it is 2 minutes old. Back or Forward to a page kept in memory takes the beat the page it replaces hands over: Chrome shows that page before the other one leaves, so it waits for the hand-over (a `storage` event, at most 2 s, `RESTORE_WAIT_MS`) before it decides to beat; a hand-over slower than that leaves the tab counted twice for up to 2 minutes. A copy of the tab (Duplicate, a link opened in a new tab) beats at once (one copied in the few seconds between a page leaving and the next one starting to count waits up to 2 minutes). So the count is the tabs shown in the last 2 minutes, each once. Beats in the last 2 minutes, by page kind (the page each tab was on at its last beat, so after a full load the new page's kind shows at the tab's next beat, at most 2 minutes later); a strip of the last 15 minutes. The dashboard home's card shows the same count, with the strip's first minute under it ("2 tabs 14 minutes ago") and a trend arrow, but only once the server was already counting at that minute (the live report's `startedAt`); just after a restart it says what the number counts and has no arrow. | E (memory) |
| Today, This week, This month (with yesterday, last week, last month) | `visit.day` summed over the day, `visit.week` over the ISO week (from Monday), `visit.month` over the month. Not affected by the date filter. | E |
| All time | `visit.day` bucket 0 in `stats_total`: browsers since counting began. | E |
| Visitors per day | `visit.day` (all buckets) and its bucket 0 (first visits) per day. | E |
| New and returning | `visit.day` bucket 0 against buckets 1 to 4, over the dates. | E |
| Time since the last visit | `visit.day` buckets 1 (1 day), 2 (2 to 7 days), 3 (8 to 30), 4 (31 or more). | E |
| From a first visit to an account | `journey` buckets 1 to 11: visited, opened a lesson, played a video, finished a video, started practice, finished a set, started a unit test, handed one in, started the exam, handed it in, has an account. Each once per browser; steps need not happen in order. A practice set counts as started at its first answer (see the note under Lessons). | E |
| Needs a look | Top five lessons for each of: biggest video drop-off (share of browsers that started the video and didn't reach 90 %; at least 5 starts), lowest first-try accuracy (the lesson's questions in any mode, lessons with at least 20 first tries), most practice sets left unfinished (at least 5 starts). Each lesson links to its page. | E, derived |

### Lessons (by unit) and one lesson

The Lessons tab lists every lesson by unit: opened, started the video, finished it, finish rate, watch time, and practice started and finished. Above the lists, "Lessons per day"; below them, Answers, Most common mistakes and Review (the next table). A lesson's own page has Video, Practice set, and Questions (Mistakes for account holders).

**When a practice set counts as started:** at its first answer. Before the redesign (Nov 30) it counted as soon as Start practice was pressed, and counts from before then keep that meaning. The dashboard says so wherever it counts practice starts (`PRACTICE_START_NOTE` in `model.ts`).

| Figure | Everyone (E) | Account holders (F) |
|---|---|---|
| Lessons per day | `lesson.view` and `video.reach` 0 per day (lesson opens and videos started), and `video.sec` per day (watch time, every lesson together) | not shown |
| Opened | `lesson.open` (once per browser) | not shown |
| Opens | `lesson.view` (every time) | not shown |
| Started the video | `video.reach` bucket 0 | accounts that played it |
| How far into the video | `video.reach` 0, 10 ... 100 %: how much of the video was played (`maxWatchedSec / durationSec`). Since Nov 30 `maxWatchedSec` counts the seconds of the video actually played, not the furthest point reached, so a skip or a seek adds nothing (`docs/REDESIGN.md`, "Video watched") | the tenth of the video played, per account |
| Finished it | `video.reach` 90 (the site's 90 % rule) | 90 % or more played, or marked complete |
| Watch time | `video.sec`: seconds of playback | summed `watchedSec` |
| Opened but never played | `lesson.open` minus `video.reach` 0 | not shown |
| Studying it each day | `lesson.day` per day (series route) | not shown |
| Rewatch and link jumps | `video.jump`: opened at a set time (`?t=`) | not shown |
| Video load errors | `video.error` | not shown |
| Practice started, finished | `practice.reach` 0 and 100 (started: at the first answer, see above) | accounts with a started or finished set |
| Question by question | `practice.reach` k: answered k questions (1 to 99), 100 finished. Since Dec 2026 the bonus question's answer is saved with the set but not as one of its answers, so k stops at the set's own question count (a bonus used to push it one higher), and a set left with every question answered is finished (100) when the learner leaves it | most questions answered in one set |
| Scores | `practice.done` band of every finished set (the whole spread hidden when any band holds 1 to 4, section 2) | each account's best band (the same rule) |
| Saved by the bonus question | `bonus`: finished sets where a right bonus question made up for the one miss (scored 100 %) | not shown |
| Unit steps | `unit.reach` 0 to 5: opened a lesson, played a video, started practice, finished a set, started its test, handed one in | not shown |
| Questions (one lesson): First tries, Right first time (Easier, Standard, Harder), Time per question, Hints used, left blank or "Show me how" | `answer`, `answer.sec`, `hint` and `blank` for the lesson's questions: first tries in these dates, in any mode | not shown |
| Most common mistakes (one lesson) | `mistake` for the lesson's questions | times made, summed over accounts, with how many accounts made it |

### Answers, mistakes and Review (on the Lessons tab)

| Figure | How it is computed | Source |
|---|---|---|
| First tries per day | `answer` per day: every question answered for the first time, in any mode, across the site | E |
| By mode | `answer` by mode (Practice, Review, Untimed test, Unit test, Exam): first tries, right first time, time per question (`answer.sec`), blank or "Show me how" (`blank`). With a unit chosen, only that unit's lessons. Answers from the practice modes the site no longer has (one question generator's practice, the mastery challenge) count under Practice, and a note says how many. | E |
| Most common mistakes | Everyone: `mistake` (`<question generator>:<mistake>`), a wrong part matched a known mistake, with the lesson it came from (the top 20). Account holders: times made, summed over accounts, with how many accounts made it. | E, F |
| Review: sets started, finished | `review.start` and `review.done`, every review together (practice your mistakes, plus check-ins on questions answered right a while ago) | E |
| Review: browsers that started one, finished one | `review.reach` 0 and 100: a browser counts once for each lesson's review and once for a mixed one, the first time in these dates | E |
| Review: question by question | `review.reach` k, every review together, as "at least this far" (reviews differ in length) | E |
| Review: scores | `review.done` bands and levels, every review together (hidden when any review's own spread is hidden) | E |
| Review: accounts that started one, finished one | account facts `review` | F |

**Counted but not shown.** The site still sends `mastery` (the skill levels it keeps internally), and older builds sent `skill.*` (practice of one question generator) and `challenge.*` (the mastery challenge); the server keeps and hides them like any spread (section 2), and the account facts still hold `skills`, `skillPractice` and `challenge` (section 7). The dashboard shows none of them.

### Tests (each unit, then the exam)

| Figure | Everyone (E) | Account holders (F) |
|---|---|---|
| Started | `test.reach` 0 (`exam.reach` 0): browsers, first start in these dates; with `test.start`, every test started, retakes included | accounts that started it |
| How far in while the clock ran | `test.reach` 25, 50, 75, 100: share of questions answered while the test runs (sent from `saveAssessment`) | not shown |
| Handed in | `test.done` (every hand-in, retakes included) | accounts with a hand-in |
| Ran out of time | `test.timeout` (every test that ran out) | accounts that ran out at least once |
| Not handed in, Never handed in | "Not handed in": `test.start` minus `test.done`, tests started minus tests handed in, both counted per test taken (a start near the end of the dates may be handed in the day after) | "Never handed in": accounts that started and never handed one in |
| Answered at hand-in | `test.answered` 0, 25, 50, 75, 100 % | not shown |
| Levels R, 1 to 4 | `test.done` bands folded into levels (all hidden when any band holds 1 to 4, section 2) | best band per account, as levels (the same rule) |
| By category (Knowledge, Application, Thinking, Communication) | `test.cat` / `exam.cat` bands as levels (the same rule, per category) | not shown |
| Untimed version | `utest.reach` 0, k, 100 and `utest.done` (the score spread is hidden whole when any band holds 1 to 4) | accounts that started and finished it |
| Exam by part | `exam.part`: the marks on each unit's part, as levels (the same rule, per part) | not shown |
| Tests per day | `test.start` and `test.done` per day; exams handed in | not shown |

### Accounts

| Figure | How it is computed | Source |
|---|---|---|
| Accounts | rows in `users`, admins left out | S |
| Made in these dates, Accounts made per day | `users.created_at` by Eastern day | S |
| Saved progress | rows in `progress` | S |
| Active in 7 days, in 30 days | `progress.updated_at` within 7 or 30 days | S |
| Signed in now | accounts with a session that hasn't expired | S |
| Sign-ups, sign-ins, failed sign-ins (per day) | `auth.signup`, `auth.login`, `auth.login_fail`, counted by the server (browsers can't send these) | S (counters in the count tables) |
| The account form | `account.form` 0 opened, 1 signed up, 2 signed in | E |
| Signed-in browsers per day | `visit.acct`: a day a browser visited with an account hint | E |
| Accounts with progress, Started a review | account facts | F |
| Active accounts per day | accounts with that Eastern day among their activity days (the newest 120 per account) | F |
| Sign-up weeks | accounts made each ISO week (the last 12), and how many were active in that week and each week after | S + F |

### Site

| Figure | How it is computed | Source |
|---|---|---|
| Page views per day, by kind | `page` (page kind: home, units, a unit, a lesson, practice, tests, progress, settings, privacy, prints, page not found and so on). An old id link that moves to its slug address (Dec 2026) counts once, as the same page twice in a row counts once; the one exception for now is an old review link with a lesson id in `?lessonId=`, counted before and after the move (`lib/stats/pages.ts` reads the raw value; `docs/HANDOFF.md` 11.2) | E |
| Activity by hour (Eastern time) | `page.hour`: the Eastern-time hour (0 to 23) of every page view, added up over the dates | E |
| Devices | `visit.device`: phone, tablet or computer, once per browser per day | E |
| How they arrived | `visit.from`: direct or bookmark, search engine, social media, school tools, another site; once per tab, from the kind of site only (never the address) | E |
| Prints | `print`: worksheet, notes or unit pack, by lesson or unit | E |
| Pages that crashed | `error` (the crash screen was shown), by page kind. Since Dec 2026 a page whose code didn't load (offline, or a chunk a deploy removed) shows "This page couldn’t load." instead and isn't counted, so offline visits don't swell this | E |
| Page not found | `page` with kind not-found | E |
| Videos that didn't load | `video.error` by lesson. Since Dec 2026 it also counts a video that failed before the player was listening (an offline visit), once, so the count may rise a little with no change in real failures | E |
| Server | uptime, memory (RSS and heap), database size (`page_count × page_size`), daily count rows, account summaries and how many wait to be rebuilt, free disk where the database lives | S |
| Counts received | requests, counts, dropped tuples, rate-limited, opted out (GPC or DNT: nothing was read) and refused, since the server started and in the last hour | S |
| Pipeline jobs | `lesson_jobs` by status | S |

### Not collected

Location, search terms, referrer addresses, browser strings, answer or notes text, playback speed, caption or quality settings, notes interactions, and any per-student view. There is no teacher or class view.

## 7. Account facts, field by field

One JSON object per account (`account_facts.facts`, about 1 to 5 KB), built by `factsOf()` from the saved progress state. Anything malformed is skipped; a state that isn't a progress state is stored as `{}` so it isn't retried every hour.

| Field | Shape | From |
|---|---|---|
| `days` | Eastern days with activity, the newest 120 | answers, sessions started and finished, each video's last update and, from Dec 2026, every day it was played on (`VideoProgress.days`, so a day spent only watching still counts after the video plays again later; at most 1,000 days read per video and 20,000 per account; a state saved before then counts as before), skills last seen |
| `videos` | lesson → [tenth of the video played 0 to 10 (from `maxWatchedSec`, section 6), completed 0 or 1, seconds watched] | only videos actually played |
| `practice` | lesson → [sets started, finished, most questions answered in one set (up to 99), best band or -1] | lesson practice sessions |
| `skillPractice` | skill → [started, finished] | practice sessions scoped to one skill (older builds; not shown) |
| `tests` | unit → `t` [started, handed in, timed out, best band, best answered quarter] and `u` [started, finished, most answered] | timed and untimed unit tests |
| `exam` | course → [started, handed in, timed out, best band] | exam sessions |
| `review`, `challenge` | [started, finished] | review and challenge sessions (the challenge: older builds; not shown) |
| `skills` | skill → level 1 (attempted) to 4 (mastered) | skill progress (not shown) |
| `mistakes` | `<skill>:<mistake>` → times made (the 200 most frequent) | skill progress |

An id is kept only when it has the shape of its kind (`ID_RE` in the contract), and each account keeps at most 400 lessons (for videos, and again for practice sets), 600 skills (levels, and again for skill practice), 60 units, 10 courses and 200 mistakes. The course has 14 lessons, 3 units and 72 skills now, so a real account never comes near these; an account saving made-up ids keeps its facts under about 260 KB, even with every id at the 120-character limit (`MAX_KEY_LENGTH`). Facts stored by an older build are read back with the same limits.

Scores use the site's own rule (marks when a test has them, otherwise questions right; a practice set redeemed by the bonus question counts as 100 %) and are kept as bands (under 50, 50s, 60s, 70s, 80s, 90s, 100).

The facts read the sets as stored. Since Dec 2026 a practice set's bonus answer is saved with the set's session id but not as one of its answers (`docs/HANDOFF.md` 5.7), so a missed bonus no longer lowers the set's band and "most questions answered" stops at the set's own count. A copy uploaded by an older version still holds old sets the old way (a missed bonus as one more wrong answer) until a device on the new version syncs and uploads its settled copy.

## 8. Tests

- `server/accountFacts.test.ts`: a fixture state gives exact facts; malformed input gives `{}` without throwing; a state with 100,000 made-up ids of every kind keeps only the per-account limits; facts stored by an older build are read back within them; the 5-minute throttle; the backfill handles one account per tick, reads on past the first page of ids and stops on dispose; a skipped save and the rest of a spent budget are caught up 5 minutes later; facts are deleted with the account.
- `server/adminAnalytics.test.ts`: the gate (401, 403, cross-site, 404 with no admins); the report shape with seeded counts (series, hours, uniques, system); admins left out, including an account made after its name was listed; a spread with any cell under 5 hidden whole, for accounts and for anonymous counts in the range and all time (one browser's hand-in today never shows its band); the series route, which refuses score and mastery metrics; junk accounts capped per account and across accounts, with the real figures unchanged and one warning; the 60 s cache, its 8 ranges and its size limit; Refresh (`fresh=1`) and its 10 s limit; `/live` never cached; `invalid_range`.
- `src/admin/analytics/chartMath.test.ts` and `model.test.ts`: scales and paths, reach curves, the funnel, hiding a whole spread (no spread is ever partly shown), levels from bands (no level gives a hidden band away), the server's `-1` rows drawn as hidden with their activity counts kept, sums over keys, formats, presets and the filter address, grouping by the unit that lists a lesson, unknown ids, lesson, test and exam figures, "not handed in" with retakes, answers added up by lesson and by mode (the retired practice modes counted as practice), mistake labels (only the rows shown are labelled), Review, page names (never a retired page or mode) and the ranked lists.
- `src/admin/analytics/charts.test.ts`: a line chart whose data gets shorter under the pointer drops the old point instead of reading past the end.
- `src/admin/analytics/tabsText.test.ts`: every tab rendered from a report full of counts about question generators, mastery levels and the retired practice modes: no text, `aria-label` or `title` names them, and nothing links to the old Skills tab (an old link shows the overview); the watching and practice-start notes; a mistake's label drawn with KaTeX on the Lessons tab and a lesson's page, with no dollar signs or LaTeX shown, its tooltip `mathTextToPlain`'s plain maths (no TeX, and no "squared" or "to the power"), its screen-reader words still from `mathTextToSpeech`, and its wrapper positioned (`relative`) on the bar and on the "Show as table" row header.
- `src/lib/stats/index.test.ts`, "on the site now": one beat per tab in any 2 minutes, across a typed address and a reload, after Back to a page kept in memory (in Chrome's order, where the page is shown before the page in between leaves and hands its beat over through a `storage` event, and in the other orders; with and without a `visibilitychange`), at once after 2 minutes on another site, waiting at most `RESTORE_WAIT_MS` (2 s) for the hand-over and taking one that comes late, a page shown again that leaves before its hand-over arrives, at once in a copy of the tab, and not held off by a beat the Settings switch stopped.

All fixtures are made up; no test holds real data.
