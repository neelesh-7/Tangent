# Khan Academy: content and learning flows, plus teacher tools (research notes for Tangent)

Explored on 2026-11-04 in the user's real Chrome, logged in, plus a fresh logged-out headless browser that I used only to take screenshots of public pages. I worked mainly on **Calculus 1 → Unit 2 "Derivatives: definition and basic rules"**. I also looked at the Precalculus course list (for vectors), the teacher dashboard, and the official help center.

**Read-only.** I never pressed Check, Skip, Explain or a hint, and I never answered anything. I did not press Let's go on any quiz, unit test or course challenge, and I created no class.

I did do a few things that viewing implies, and they left traces:
- **One practice exercise.** I pressed **Let's go** on two practice exercises to see the question screen. Nothing was answered or checked.
- **A video.** I played about 7 s of one video.
- **Toggles I opened and closed.** The math keypad, the scratchpad and the lesson-list collapse.

These traces are useful evidence of how Khan logs activity (see §8).

The companion file `khan-learner.md` already covers these. This file does not repeat them:
- profile, streak and level bar, and settings
- the course skill grid
- the full mastery-level rules and Mastery Challenges

Screenshots are in `img/`. The images marked "logged out" come from the headless browser, so they show Log in / Sign up instead of the user's name. The logged-in UI is identical apart from the header.

---

## 0. Content hierarchy and the real numbers

```
Course (e.g. Calculus 1: 8 units, 171 skills)
 └─ Unit (Unit 2: 25 skills)
     └─ Lesson (13 lessons in Unit 2), with no landing page of its own
         └─ Items: ▷ video · 🗎 article · ✎ exercise (1 exercise = 1 "skill")
     └─ Quiz cards between lessons (⚡), then the Unit test at the end (★)
 └─ Course challenge (30 questions, covers the whole course)
```

A lesson has **no page of its own**. Its title on the unit page links to the lesson's first item. After that, the lesson exists only as the left-hand "playlist" panel in the content player (§3).

### Unit 2 inventory (counted from the page)

| # | Lesson | Videos | Articles | Exercises (skills) |
|---|---|---|---|---|
| 1 | Average vs. instantaneous rate of change | 5 | 1 (notation review) | 3 |
| 2 | Secant lines | 7 | 0 | 2 |
| 3 | Derivative definition | 7 | 1 (structured practice) | 1 |
| 4 | Estimating derivatives | 1 | 0 | 1 |
| 5 | Differentiability | 4 | 1 (proof) | 2 |
| | **Quiz 1**: 9 skills → **9 questions, "9 to 18 minutes", "up to 720 Mastery points"** | | | |
| 6 | Power rule | 2 | 1 (justification) | 3 |
| 7 | Derivative rules: constant, sum, difference, constant multiple | 3 | 1 | 2 |
| 8 | Combining the power rule with other derivative rules | 3 | 0 | 3 |
| | **Quiz 2**: 8 skills → **8 questions, "8 - 16 minutes", 640 MP** | | | |
| 9 | Derivatives of cos(x), sin(x), eˣ, ln(x) | 4 | 3 (proofs) | 2 |
| 10 | Product rule | 4 | 2 (proof, review) | 2 |
| 11 | Quotient rule | 5 | 1 (review) | 3 |
| 12 | Derivatives of tan, cot, sec, csc | 2 | 0 | 1 (**7 questions, "Get 5 of 7"**) |
| | **Quiz 3**: 8 skills → 640 MP | | | |
| 13 | Proof videos | 9 | 0 | 0 |
| | **Unit test**: **25 questions, "25 - 50 minutes", "up to 2,500 Mastery points!"** | | | |
| | **Totals** | **56** | **11** | **25** |

The rules these numbers follow:
- **Videos** are typically 4–8 min (7:16, 6:39, 6:10, 4:46, 4:28, 2:40 seen).
- **Exercises** are 4 questions ("Get 3 of 4 questions to level up!"). A few have 7 ("Get 5 of 7 questions to level up!").
- **Quizzes** have 1 question per skill covered and a time estimate of 1–2 min per question.
- **Unit tests** have 1 question per skill in the unit (25 for 25), estimated at 1–2 min each.
- **Course challenge**: "30 questions • 30 - 45 minutes" for a 171-skill course, so it samples the course rather than covering every skill.
- **Mastery points** on the cards are 80 per skill for a quiz and 100 per skill for a unit test.

Minimums from the help center: a quiz has at least 5 questions, a unit test at least 9, a course challenge exactly 30, and an exercise 4–7.

The Calculus 1 unit page has **no "About this unit" block**. `khan-learner.md` saw one on Integral Calculus, so it varies by course. Precalculus units end with a "**<Unit>: FAQ**" article. Precalculus also shows "Not feeling ready for this? Check out Get ready for Precalculus." under the breadcrumb.

---

## 1. Unit page (`/math/calculus-1/cs1-derivatives-definition-and-basic-rules`)
Screenshots: `img/khan-unit-page-lessons-practice.png`, `img/khan-mobile-unit-page.png`.

### Header
- breadcrumb "🏠 · Math · Calculus 1"
- H1 **"Unit 2: Derivatives: definition and basic rules"**, and **"25 skills ⓘ"**
- the mastery legend: Mastered / Proficient / Familiar / Attempted / Not started / ⚡ Quiz / ★ Unit test
- one strip of 25 skill squares with ⚡ after squares 9, 17 and 25, and ★ at the end

Each square is a link straight to that exercise. Screen readers hear "Power rule (positive integer powers): unfamiliar".

### Lesson cards
One white card per lesson, with the H2 lesson title and two columns:
- **Learn**: rows with a type icon and a title. Screen readers also hear "(Opens a modal)".
  - Status is drawn *on the icon*: a partly watched video gets a blue bar under its ▷ (accessible name "started").
  - An opened article gets a blue ✓ badge (accessible name "completed").
- **Practice**: one grey tile per exercise. Each tile shows:
  - the exercise name in bold
  - "Get 3 of 4 questions to level up!"
  - a button
  - a right-hand cell with the mastery state ("Not started")

Only one tile on the whole page is the **recommended next skill**. It gets a blue top border, the label **"Up next for you:"** and a solid blue **Start** button. Every other tile has an outline **Practice** button.

### Quiz cards
These sit between lesson groups: small "Quiz 1", then "**Level up on the above skills and collect up to 720 Mastery points**", an outline **Start quiz** button and a robot illustration.

### Unit test card
At the very end: "**Level up on all the skills in this unit and collect up to 2,500 Mastery points!**" and a **Start Unit test** button.

### Other details
- The sticky left sidebar lists the course's units, with a Course challenge card at the bottom. That card reads "COURSE CHALLENGE: IN PROGRESS" / "Resume Course challenge" once one has been started.
- On this page the blue **Level up →** button in the streak bar deep-links to **this unit's unit test**. It is "the single biggest next step", and different from the exercise link it shows elsewhere.

---

## 2. The shared content player (videos, articles, exercises, quizzes, tests)

Every content item opens in the **same two-pane shell**. Screenshots: `img/khan-video-page.png`, `img/khan-exercise-question.png`.

### Left panel: the lesson playlist
- A rounded card with the course icon and "Calculus 1".
- A small blue caps line "COURSE: CALCULUS 1 > UNIT 2". Both parts are links.
- Bold "**Lesson 1: Average vs. instantaneous rate of change**", with ‹ › buttons ("Previous in course" / "Next in course") that jump to the previous or next *lesson*.
- The lesson's items as rows: icon and title, truncated with "…". **Only exercises show a status line** ("Not started").
  - The current item has a pale-blue fill and a blue left bar.
  - Video and article icons show their progress bar or ✓.
- At the bottom of the panel: a grey breadcrumb box ("Math > Calculus 1 > Derivatives… > Lesson") and the footer links.
- A round **‹ "Close content list"** tab on the panel edge collapses the playlist. The content then goes full width, a "theatre mode" for video. A › tab brings it back.

### Main panel header
- the H1 item title
- two links: "**Microsoft Teams ↗**" (share to Teams) and "**🔗 Share link**" (copy the URL)

### Sticky bottom bar
- Videos and articles: a single blue button at the bottom right whose label names the *next item's type*. Seen: "**Up next: video**", "**Up next: exercise**", "**Up next: Lesson 11**". So the learner always knows what is coming, and it is one tap away.
- Exercises, quizzes and tests: the bar holds the practice controls instead (§5).

### Mobile (390 px; `img/khan-mobile-exercise-question.png`)
- The playlist disappears.
- The header shrinks to "📖 Differentiate products" (the book icon opens the lesson list) and a share icon.
- The bottom bar keeps every control, but "Do 4 problems" wraps to two lines and gets cramped.

---

## 3. Video page
Seen logged in. Screenshots: `img/khan-video-page.png`, `img/khan-video-transcript-tab.png`.

### Player
- A **YouTube embed** in Khan's frame. The poster frame shows a big title card ("Derivative as a concept") over a dim chalkboard still, with a large **blue circular play button** and "Watch on ▶YouTube" at the bottom right.
- Playing it shows YouTube's own controls:
  - volume, **CC** and **⚙** at the top right
  - a centre pause button
  - time "0:07 / 7:16"
  - a red scrubber
  - fullscreen
  - captions drawn on the video
- ⚙ opens a menu with Quality (720p), **Speed** (Normal), Captions (English – Default), Audio Track (English (US) original) and More options.

### Under the player
- Tabs **About | Transcript**:
  - **About** is a 2–3 sentence summary of what the video covers and which notations it introduces.
  - **Transcript** is a scrollable box of rows like "**0:02**  of a slope of a line." The **current line is highlighted blue with a blue dot** and follows playback. Timestamps are clickable to seek.
- Discussion tabs **Questions | Tips & Thanks**:
  - Gate copy: "**Want to join the conversation?** To get started, your account must be at least 3 days old, have a verified email address, and have at least 5,000 energy points."
  - "Sort by: Top Voted ▾".
  - Each post shows avatar, name, "9 years ago", the question, "**Answer** • 1 comment", "(23 votes)", Upvote, Downvote, Flag and "more ▾". Answers are indented under the question with small badge icons.
- The licence line "Creative Commons Attribution/Non-Commercial/Share-Alike" and a "Video on YouTube" link.

### Completion rules (help center)
- A completed video gets a full coloured bar plus a ✓ on its icon. A partly watched one gets a half bar. An unviewed one gets no bar.
- The video counts as **incomplete** if you:
  - skip *any* section, even a few seconds
  - jump to the next item before it ends
  - open another video while it is still playing
  - close it before the last second
- Speeds up to 2× still count.
- Teacher reports use the same rule: fast-forwarding means not complete.
- I played 7 s and the icon got the "started" partial bar.

---

## 4. Articles (text lessons with worked examples)

I saw three kinds.

### 4a. Review article ("Quotient rule review", "Product rule review")
Screenshots: `img/khan-article-worked-example.png`, `img/khan-article-check-understanding.png`.

1. An italic one-liner between two hairlines: "Review your knowledge of the Quotient rule for derivatives, and use it to solve problems."
2. H2 **"What is the Quotient rule?"**: one sentence, the rule in display maths, then a plain-English restatement ("Basically, you take the derivative of f multiplied by g, subtract…").
3. "Want to learn more about the Quotient rule? **Check out this video.**", which links back to the lesson video.
4. H2 **"What problems can I solve with the Quotient rule?"** → **Example 1**, a *two-column derivation*:
   - Every line starts with "=", so the steps line up.
   - A grey annotation sits at the right of each line: "Quotient rule", "Differentiate sin(x) and x²", "Simplify", "Cancel common factors".
   - This is the most copyable pattern on the site.
5. **"Check your understanding"**: a grey card with
   - "PROBLEM 1" in small caps
   - a pager of dots at the top right (●○) when there are 2+ problems
   - the prompt, e.g. "f(x)=x²eˣ, f′(x)= [math input ⌨]"
   - an "**Explain**" link (reveals the worked answer; not pressed) and a blue "**Check**" button
6. "Want to try more problems like this? **Check out this exercise.**" links to the matching practice exercise.
7. **Example 2** does a table-of-values problem the same way, followed by another Check-your-understanding card.

Opening the article was enough to give it the **✓ completed** badge in the playlist. Teacher reports likewise count an article as complete once it has been *accessed*.

### 4b. "Structured practice" article ("Finding tangent line equations using the formal definition of a limit")
Screenshot: `img/khan-article-structured-steps.png`.

- Italic intro: "This structured practice takes you through three examples of finding the equation of the line tangent to a curve at a specific point."
- The key formula, then a labelled diagram (curve f, point c, "Slope = f′(c)").
- **Example 1** (f(x)=x² at x=3) is broken into **STEP 1 … STEP 4**. Each step is its own grey card with a question:
  - STEP 1: multiple choice, "Choose 1 answer:" with circled A–D limit expressions
  - STEP 2: "f′(3) = [ ]"
  - STEP 3: "( [ ] , [ ] )", two inputs for the point
  - STEP 4: "y = [ ]"
  - Each card has "Explain" and "Check".
  - Short prose between the cards explains *why* the next step is needed ("To find the complete equation, we need a point the line goes through.").
  - It ends with "And we're done!" and a graph of the tangent line.
- **Example 2** shows only STEP 1.
- **Example 3**: "**Let's do this one without all the steps.**" It is a single "y = [ ]" input.

That is explicit **fading of scaffolding**, from 4 guided steps to 1 step to none.

### 4c. Proof or justification articles
"Proof: Differentiability implies continuity", "Justifying the power rule". Prose and displayed maths, with no checks.

Whether these in-article Check-your-understanding questions affect mastery, I could not tell without pressing Check. They do not show up as skills anywhere.

---

## 5. Exercise page
Seen logged in: Differentiate polynomials and Derivative as slope of curve. Seen logged out: Differentiate products, Basic derivative rules: find the error, and the tan/cot/sec/csc exercise.

### 5a. Splash (logged in only)
- A big royal-blue card: "**Ready to practice?**" / "Okay, show us what you can do!" / "**4 questions**". The 7-question exercise says "7 questions".
- Blob characters at the bottom of the card, and a blue **Let's go** at the bottom right.
- **Logged out there is no splash.** You land on question 1 immediately. That is better for Tangent's no-account rule.

### 5b. Question screen
Screenshots: `img/khan-exercise-question.png`, `khan-exercise-7-problems.png`, `khan-exercise-find-the-error-choices.png`, `khan-exercise-graph-multiple-choice.png`.

- **Centre column, about 600 px wide**: the problem in KaTeX, e.g. "d/dx(−2x⁵ − 3x³ + 1) = [ ]". It sits right under the H1 and share links.
- **Answer input types seen in Unit 2**:
  - **Math expression box**: an inline box with a small "−× +=" keypad button inside its right edge.
  - **Multiple choice**: "Choose 1 answer:", then full-width rows separated by hairlines, each with a circled letter A–D and KaTeX content. Answers can be numbers, limit expressions or "Step 1 / Step 2 / Step 3 / Emma did not make a mistake".
  - **Comparison**: "Compare. g′(1) ___ g′(8)" with choices **<** and **>**, above a static graph of y=g(x) on a grid.
  - **"Find the error"**: a numbered worked solution (Step 1 … Step 5), then "At which step did Emma make a mistake, if at all?". This makes the learner *grade* a method.
  - **Numeric inputs inside tables and coordinate pairs** appear in the articles. Graph-plotting widgets exist on the platform, but I saw none in Unit 2.
- **"You might need: 🖩 Calculator"** appears above some problems, with a **Show Calculator** outline button under the choices.
  - The calculator is a floating, draggable (⋮⋮ handle) and resizable panel. Screenshot: `img/khan-exercise-calculator.png`.
  - It has tabs "main / abc / func", a **RAD | DEG** toggle, undo/redo, "clear all" and a 🔧 icon.
  - Keys: a², aᵇ, |a|, √, ⁿ√, π, sin, cos, tan, ( ), comma, digits, ÷ × − +, %, a/b, ← →, ⌫, **ans** and a blue ↵.
- **Related content**: under a hairline, 1–2 video thumbnails with a duration chip (▶ 6:39) and a title. They are the lesson videos for this skill.
- **"Report a problem"**: a grey underlined link at the bottom right of the question area.

### 5c. Bottom bar (sticky)
| Position | Control | Behaviour |
|---|---|---|
| left | **Ⓐ "Draw on exercise"**, plus a ˅ chevron | Toggles a **scratchpad**: a dotted-grid overlay across the whole question area, with a floating palette of pen ✎, text T, eraser, colour swatch and undo ↶. Screenshot: `img/khan-exercise-scratchpad.png` |
| centre-left | **↻ "Start over"** | Per the help center, it only becomes available after **2** wrong or skipped answers. It restarts without changing mastery |
| centre | **"Do 4 problems ○○○○"** | One hollow dot per question. They fill as you answer, and the colour shows correct or incorrect (not seen filled) |
| right | **Skip** (blue text link) | Marks the question **incorrect** and shows a **step-by-step solution with hints**, then moves on |
| right | **Check** (big button) | Grey and disabled until an answer is entered |

**No hint button is visible before you answer.** Community threads say hints ("Get help") appear only *after* a wrong answer, that using a hint makes the question count as wrong, and that quizzes no longer offer hints. I did not verify this by pressing anything.

### 5d. Math keypad popover ("open math keypad")
Screenshot: `img/khan-exercise-math-keypad.png`.

- It anchors above the input, with an ✕ to close and three tabs:
  - **123**: 7 8 9 % + − / 4 5 6 (fraction) · / 1 2 3 ( ) / 0 . (−) ⌫
  - **xπ**: only the variables that appear in *this* problem. Here that was just **x**, plus fraction, + − ·, ( ) and ⌫.
  - **Operations**: □², □^□, √, ⁿ√, subscript □ₙ, fraction, + − · ( ) ⌫
- So the keypad is **context-sensitive**. It shows only what the answer can need.
- On desktop you can just type (the help center says "^" for exponents). On touch devices the keypad is the main input.

### 5e. Behaviours I could not trigger (help center plus community)
- **Proficient** = all questions right.
- **Bonus question**: if you finish with exactly 1 wrong, a "**Bonus question**" button appears.
  - Right: the miss is erased and you get the maximum score and Proficient.
  - Wrong or skipped: the original score stands.
  - You *must* answer or skip it, or the exercise doesn't count.
  - It is not offered on long reading passages, on teacher assignments set to "same question set for all students", or on exercises whose question banks are too small.
- **Skip** was added to practice, quizzes and course challenges. It counts as wrong but teaches the full solution.
- **Retake** button at the end of any exercise, quiz or unit test: start over with a clean slate. **Course challenges cannot be retaken or restarted.**
- **Energy points** are awarded per correct answer, plus a bonus for finishing. If you Start over midway you keep the per-answer points but lose the bonus. Mastery points change only when the activity is *finished*.
- **Answer-format pitfalls** (an official article exists because so many people hit them):
  - "1/2p" is read as (1/2)·p, so you need "1/(2p)".
  - Square brackets from the hints are rejected; use parentheses.
  - The fix suggested is "Report a problem". Tangent's checker should accept equivalent forms and bracket variants.
- **End-of-activity summary** (see `khan-learner.md`): which skills levelled up, levelled down or stayed the same, plus recommended lessons. This is Khan's "personalised from mistakes" loop. There is no per-question "you made *this* error" diagnosis.

---

## 6. Quiz, unit test and course challenge landing pages (not started)
Screenshots: `img/khan-quiz-landing.png`, `img/khan-unit-test-landing.png`, `img/khan-course-challenge-landing.png`.

All three use the same player shell. The left panel shows the single item ("Quiz 2 / Derivatives: definition and basic rules") over a hand-drawn illustration: a hand ticking a checklist, a hand writing on a document, or a book and pen. The main panel is a big royal-blue card with a mascot and a **Let's go** button at the bottom right.

| Item | Headline | Sub-line | Meta line |
|---|---|---|---|
| Quiz 1 | **Time for a quiz?** | Get ready for questions on the unit so far. | **9 questions • 9 to 18 minutes** |
| Quiz 2 | Time for a quiz? | (same) | **8 questions • 8 - 16 minutes** |
| Unit test | **All set for the unit test?** | Welcome to the unit test — where you get to test your skills for the entire unit! | **25 questions • 25 - 50 minutes** |
| Course challenge | **Ready for a challenge?** | Test yourself on the skills in this course and earn mastery points for what you already know! | **30 questions • 30 - 45 minutes** |

- **No timer is announced.** The minutes are an estimate, not a limit.
- Quizzes and tests are **mixed-skill**. Getting a skill right while already Proficient is the *only* way to reach **Mastered**, and a miss levels a skill down. Full table in `khan-learner.md` §9.
- Khanmigo is disabled inside all of these.
- The course-page hover tooltips (from `khan-learner.md`):
  - "Quiz 1: 7 questions — Practice what you've learned and level up your skills!"
  - "Unit test: 37 questions — Level up on all the skills in this unit"

---

## 7. Precalculus check (vectors, for MCV4U)
- Precalculus Unit 6 "Vectors" has 11 skills, all **2-D**: intro, components, magnitude, scalar multiplication, add, subtract, direction, magnitude and direction ↔ components, word problems.
- It has nothing on **3-D vectors, dot or cross product, lines and planes in R³, or intersections**. Those are the MCV4U vectors strand, and Khan scatters them across Linear Algebra.
- For Tangent this is a real content gap Khan does **not** fill for Ontario students.
- Precalc also has a unit "Limits and continuity" duplicated from Calc 1, and an advert for free Schoolhouse.world peer tutoring.

---

## 8. How activity is logged (side effects I observed)

The `/profile/me/progress` table has the columns **ACTIVITY | DATE | LEVEL CHANGE | CORRECT/TOTAL PROBLEMS | TIME (MIN)**, with a summary of "7 exercise min / 21 total learning min" and the note "Latest activity may take 10 mins to show below."

Just **opening** an item creates a row:
- a quiz landing, a unit test landing or the course challenge landing, each with "– – – 0"
- the exercise I opened, with 1 min
- the articles, with 2 and 5 min
- the video, with 2 min

Time is counted while the page is open. Merely *visiting* an assessment landing logs it, which inflates the history with non-attempts. **Tangent should log only real attempts.**

---

## 9. Logged-out experience (relevant to "no sign-up wall")
Screenshots: `img/khan-loggedout-first-visit-banners.png`, `img/khan-levels-tour-modal.png`.

- **Everything works logged out**: videos, articles and exercises, and the exercise skips its splash. But progress is not saved. The help center says video progress "can't be recorded" when you are logged out.
- **On a first visit, 4 sign-up and consent layers stack on top of the content**:
  1. A dismissible info bar: "ⓘ **Log in or Sign up** to save your future progress! All content is 100% free. ✕". Exercise pages say "More for teachers: **Sign up** free to assign practice, track progress, and more."
  2. A dismissible hero: "**Turn learning into progress.** Create a free account as a… [Teacher] [Student] [Family] ✕".
  3. A cookie dialog at the bottom left: "Use of cookies…" with [Accept All Cookies] [Strictly Necessary Only] [Cookies Settings].
  4. On the first content view, a 4-step tour modal: "**Reach new Levels!** Boost your learning by reaching Proficient or higher in as many skills as possible. Our new banner tracks your progress for all skills on our site!", with "Step 1 of 4" and **Next**.
- The **streak and level bar** ("Start leveling up and building your weekly streak!", "0 week streak", "Level 1, 0/1 skill") is shown even when you are logged out, even though it can't persist.
- Header: Explore ▾ · Search · logo · Donate ↗ · **Log in** · blue **Sign up**.

---

## 10. Teacher tools

### 10a. What I could see without creating anything
Seen logged in at `/teacher/dashboard`.

**Header**: a dark-navy band "**Welcome, Neelesh Sirdana**" with "Add your school ✎" on the right. Tabs: **Classes | Students | Resources**.

**Classes tab, empty state**
- A card with three kid avatars and a high-five doodle: "**It's better with students!** Get a live view into your students' progress, targeted assignment recommendations, and so much more!" with a blue **Create a class** button (not pressed).
- "Continue onboarding with Khan for Educators" card, with HIDE:
  - "Hi, <name>! Continue your Khan for Educators onboarding here." and **Get Started**
  - a 3-step checklist: Plan: Get to know Khan Academy [Start] → Engage: From preparation to pedagogy → Measure: Foster lasting success
- Right rail "**Help and tips**":
  - Making assignments and mastery goals for your students ›
  - What reporting options are available… ›
  - What courses have Mastery enabled? ›
  - Guide to the LearnStorm tracker ›
  - "Need more help? Visit our Help Center ↗"

**Students tab**: "Your students (0)", an **Actions** menu, and a table with columns STUDENT NAME | USERNAME / EMAIL | CLASS. Empty state: "You don't have any students."

**Resources tab** (`/teacher/resources/printables`), sub-tabs Printables | Professional learning:
- Goal-setting printables
- Student printables, including "Video note-taking guide", "Student data tracker" and "**Error correction tracker / Student reflection**"
- Engagement printables: choice boards, punch cards, certificates, bingo, "Khan Koupons"
- Lesson-plan templates (1-block, 1-week)
- Family handouts ("Mastery levels for parents")
- District how-to guides
- Teacher Planning: "Skill Group Planning Sheet", "Khan Academy Grading Rubric", "Data Chat Worksheets"

**Student side**: `/join` shows "**Join your class on Khan Academy**", a single "Enter your class code" field, **Continue**, and "Back to your Learner Homepage".

### 10b. Class creation, assignments and reports (help center)
**Create a class**
1. Dashboard → **Add class**.
2. Choose "import from Google Classroom" or "from scratch" → **Create a classroom**.
3. A modal offers three ways to add students: share a class link or code, create student accounts manually (for students without email), or skip for now.
4. **Assign content**: pick one or more courses.

Students join by code at `/join`, or through Clever, Google SSO or teacher-made accounts. There is a separate Roster tab with **Add students**, and the teacher can reset passwords for under-13 students.

**Assignment (5 steps)**
1. Teacher Dashboard.
2. Pick the class.
3. **Assign**.
4. Tick checkboxes in a tree: unit ▸ lesson ▸ items (videos, articles, exercises, quizzes, unit tests, course challenge at the bottom). There is a "Search for content" box and a course dropdown.
5. Press the blue **Assign (n)** button. A modal opens with:
   - "different vs **same question set** for all students". The same set disables Start over and the bonus question.
   - which classes and students
   - **Start date/time** and **Due date/time**

Behaviour of assignments:
- If "all students" is selected, students who join later get the assignment automatically.
- Students see assignments sorted by due date.
- The help center advises 1–2 items at a time ("60 assignments can be overwhelming").
- You can also assign from any content page through an **Assign** button near the top.

**Unit Missions** have replaced Course Mastery goals:
- One assignment covers every practice item in a unit.
- It is complete when every skill is Proficient or better.
- Units can be drag-ordered, each gets its own due date, and Khan recommends spacing them ≥ 2 weeks apart. The course challenge can be added as an option.

**Reports**
- **Activity Overview**: assigned and unassigned work, learning time, skills, mastery.
- **Assignments – Scores**: per-assignment scores, **Download CSV**.
- **Assignments – Manage → Responses & Completion**:
  - videos get ✓ if watched fully; articles get ✓ if accessed
  - for exercises, **per-question Q1/Q2/Q3 columns** for each student, with **first score and best score**
  - clicking a question header shows the question, the class's response breakdown and the correct answer, "to pinpoint misconceptions"
- **Assignment card**: Date completed, **Attempts**, Skill level, **Best score**, **Student Responses** (problem-by-problem), **Preview Exercises**, Download CSV.
- **Individual Student Skills Report**: a student's work across the site, flagged with "Used 'Start over'".
- What the reports leave out: the Assignments tab does *not* show whether a bonus question was used. Unit Missions show only mastery level, not responses.

---

## 11. What is good, and what is annoying

### Good, worth emulating
1. **One unified player for every item type.** The playlist is on the left, the content in the middle, and a sticky "Up next: <type>" at the bottom. Learners never get lost.
2. **The two-column worked derivation** (steps on the left, *reason* for each step on the right in grey). It is cheap to author and makes the method explicit. This suits Tangent's "follow our teacher's method".
3. **Structured practice with fading scaffolds**: 4 guided steps → 1 step → "Let's do this one without all the steps."
4. **"Find the error" exercises**, where the learner grades a worked solution step by step. Perfect for enforcing a specific method.
5. **A context-sensitive keypad** showing only the needed symbols, plus a **scratchpad overlay** and a **pop-up calculator with RAD/DEG**. These are good mobile affordances.
6. **Related content under every question**, linking to the exact video that teaches the skill.
7. **Small, honest assessment cards**: "8 questions • 8 - 16 minutes" tells you the cost before you start.
8. **A single "Up next for you" recommendation** per page (one blue Start among outline buttons).
9. **The bonus question** forgives one slip without lowering standards.
10. **Skip that teaches**: skipping shows the full solution, so a stuck learner sees the method instead of guessing.
11. The transcript follows playback, with clickable timestamps.

### Annoying, avoid
1. **Sign-up pressure stacking** on a first visit: 2 banners, a cookie dialog and a 4-step tour, all before content. Plus an always-on streak bar that can't persist when logged out.
2. **Hidden or punitive help.** No hint until you're wrong, and a hint makes the question count as wrong (per community threads), so students avoid help.
3. **The answer checker rejects equivalent forms** ("1/2p", [ ] vs ( )). It has its own help article, with a heavily negative helpfulness score.
4. **Video completion is all-or-nothing.** Skipping 3 s, or closing at 7:13 of 7:16, means incomplete, so students rewatch for credit.
5. **Assessment landings and page visits pollute the activity log** with "–" rows and inflated minutes.
6. **Mastery-point numbers on cards (720, 2,500) mean little** now that mastery % is skill-based. Two parallel point systems.
7. **The discussion gate** (3 days, verified email, 5,000 energy points) plus 9-year-old threads. Heavy, and stale for a Grade 12 learner.
8. **YouTube embed chrome** ("Watch on YouTube", YouTube's settings menu) leaks the learner off-site.
9. **Course challenges can't be restarted**, and 30 questions for 171 skills is a long, coarse test.
10. The **vectors strand needed for MCV4U is missing** from Precalculus.

---

## 12. Copy / adapt / skip for Tangent

The rules are:
1. no sign-up wall, with progress stored locally
2. an optional username + password account
3. solutions follow our teacher's method
4. mobile-first

### Copy (more or less as-is)
- **Information architecture**: Course → Unit → Lesson → {video, notes, practice}, with a **quiz after every 3–5 lessons** and a **unit test at the end**. One practice set per skill. Unit 2 of Khan ≈ MCV4U Unit 1 (Derivative Rules) in scope.
- **Unit page lesson cards**: a "Learn" list with type icons and status drawn on the icon (partial bar, ✓), and a "Practice" tile showing "Get 3 of 4 to level up" plus the state. **Exactly one "Up next" tile** with a filled button.
- **The shared player shell** (built mobile-first):
  - the lesson playlist as a slide-over drawer on mobile, opened from a "📖 Lesson" chip
  - a sticky bottom bar whose primary action names the next item: "Up next: Practice", "Up next: Video", "Up next: Lesson 4"
- **The exercise screen**:
  - one question, a related-video link under it (pointing to **our teacher's** video and timestamp), and "Report a problem"
  - a bottom bar with **Scratchpad · Start over · "Question 2 of 4 ●●○○" · Skip · Check**
  - Check disabled until there is input
- **A context-sensitive math keypad**: only the symbols the answer can need (digits, x, ^, √, fraction, trig, ln, e, π), with tabs. Typing still works on desktop.
- **A pop-up calculator with RAD/DEG** when a question needs one ("You might need: Calculator").
- **Assessment landing card copy and numbers**:
  - "Quiz • 8 questions • about 8–16 min"
  - "Unit test • 25 questions • about 25–50 min"
  - Rule: 1 question per skill, estimate 1–2 min per question.
  - **Tangent adds an optional timer** for "timed quiz" mode, since Khan has none.
- **Bonus question** rule: exactly 1 miss earns 1 bonus question, which can erase it.
- **Retake at the end** of any practice, quiz or test. (Unlike Khan, let the course-review test be restarted too.)
- **Two-column worked examples** in our notes pages: steps with a "=" alignment and a grey reason column. Every reason must be phrased in **our teacher's** wording and step order.
- **"Find the error" question type**: show a worked solution in our teacher's method with one step wrong, then ask "At which step is the mistake?". This directly trains the method (rule 3).
- **Structured practice with fading**: guided steps → partial → "Now try one without the steps."
- **Transcript tab** that follows the video, with clickable timestamps. Also a good place to show "the method in words".

### Adapt
- **Feedback after Check**. Khan's is weak here, so Tangent should do better:
  - Wrong answer: show **why** it is wrong *immediately*, based on the specific wrong answer when it is a known misconception (e.g. "You differentiated the numerator only — remember the quotient rule is (low·d-high − high·d-low)/low²").
  - Then offer **Try again** and **Show me how**. "Show me how" opens the full worked solution in our teacher's method, step by step, revealed one step at a time.
  - **Don't silently make help cost the question.** Instead, mark the question "solved with help" (a different colour dot) so mastery stays honest without punishing curiosity.
- **Skip**: keep it as "I'm stuck → show the solution", count the question as not-yet-correct, and **queue a similar question later in the same set**. Khan just marks it wrong.
- **Mastery levels**: keep the 4–5 named levels (Not started / Attempted / Familiar / Proficient / Mastered) and the rule that Mastered needs a correct answer on a *mixed* quiz or test. Store it locally (localStorage / IndexedDB) and sync if the optional account exists. Drop the separate "mastery points" numbers. Show "X of Y skills Proficient" only.
- **Personalised questions from mistakes**: Khan only recommends lessons after an activity. Tangent should:
  - tag each wrong answer with a skill **and a misconception ID**
  - generate a "**Fix my mistakes**" set (e.g. 5 questions drawn from the last 2 weeks' misses)
  - use spaced review, like Khan's Mastery Challenge (6 questions over 3 skills, 2 each) but available any time and without the 12 h lock
- **Video completion**: count a video complete at ≥ 90% watched, *not* every second. Remember the resume position locally, and show a partial bar.
- **Activity history**: log only real attempts (at least one answer checked), not page visits. Show per-attempt "first score / best score" (Khan's teacher report idea), but for the learner.
- **Teacher tools (later, optional)**:
  - Take only the core: a class code (`/join` style, 6 characters), assign a unit / quiz / test with a due date, and a **per-question response grid** (students × Q1…Qn, with first and best score and the class's most common wrong answer per question).
  - It must work with student accounts that are *only* username + password. No email, no Clever or Google.
  - Teachers would need accounts. Keep that equally simple.
- **The mobile exercise bar**: Khan's wraps badly at 390 px ("Do 4 problems" splits over two lines). Use a single compact row: [✎] [↻] [●●○○] [Skip] [Check], with Check as the widest element.

### Skip
- Sign-up banners, the "Create a free account as a Teacher/Student/Family" hero, the onboarding tour modal and the logged-out streak bar. Also skip marketing cookies, so there is no cookie banner if Tangent sets none.
- Energy points, gems, badges and the two parallel point systems.
- The YouTube-branded player chrome. Use an embed with minimal branding, or self-host, so learners stay on Tangent.
- The public Questions / Tips & Thanks discussion with reputation gates. It needs moderation and goes stale. At most, add a "Ask your teacher" or "Report a problem" link.
- Microsoft Teams share and Khanmigo.
- Logging page visits as activity, and the 10-minute delay on progress updates.
- A 30-question course challenge over 171 skills. Offer an **exam-review test per unit** instead, plus a cumulative practice exam later.

---

## 13. Numbers cheat-sheet

| Thing | Khan value |
|---|---|
| Questions per practice exercise | 4 (most); 7 on some ("Get 5 of 7") |
| To level up an exercise | 3 of 4 (or 5 of 7). 100% = Proficient |
| Bonus question | offered when exactly 1 is wrong |
| Start over available | after 2 wrong or skipped |
| Quiz | 1 question per skill (min 5); 8–9 questions here; 1–2 min each |
| Unit test | 1 question per skill (min 9); 25 questions here; "25 - 50 minutes" |
| Course challenge | 30 questions, "30 - 45 minutes", cannot restart |
| "Mastery points" on cards | quiz 80/skill (720 for 9), unit test 100/skill (2,500 for 25) |
| Video length (Unit 2 sample) | 2:40 – 7:16 |
| Video complete | every second watched; speed ≤ 2× ok |
| Article complete | on open |
| Discussion gate | account ≥ 3 days, verified email, ≥ 5,000 energy points |
| Progress log delay | up to 10 min |

## 14. Screenshot index (`docs/research/img/`)
- `khan-unit-page-lessons-practice.png`: unit page lesson card with Learn / Practice columns
- `khan-mobile-unit-page.png`: unit page at 390 px
- `khan-course-page-skill-grid.png`: course skill grid
- `khan-video-page.png`: player shell with playlist, title, share links, "Up next: exercise" (logged out, with banners)
- `khan-video-transcript-tab.png`: About | Transcript tabs, with the timestamped transcript and current line highlighted
- `khan-article-worked-example.png`: review article, two-column derivation with reasons, then the Check-your-understanding card
- `khan-article-check-understanding.png`: in-article practice card
- `khan-article-structured-steps.png`: structured-practice STEP 1 card (A–D limits, Explain, Check)
- `khan-exercise-question.png` / `khan-mobile-exercise-question.png`: math-input question with related videos and the bottom bar (desktop and mobile)
- `khan-exercise-7-problems.png`: 7-dot exercise, "You might need: Calculator", multiple choice
- `khan-exercise-find-the-error-choices.png`: "At which step did Emma make a mistake?"
- `khan-exercise-graph-multiple-choice.png`: graph-based comparison question
- `khan-exercise-math-keypad.png`: keypad popover
- `khan-exercise-scratchpad.png`: Draw-on-exercise grid overlay and tool palette
- `khan-exercise-calculator.png`: floating calculator (main/abc/func, RAD/DEG)
- `khan-quiz-landing.png`, `khan-unit-test-landing.png`, `khan-course-challenge-landing.png`: assessment splash cards
- `khan-loggedout-first-visit-banners.png`: sign-up bar, "Turn learning into progress" hero and cookie dialog stacked
- `khan-levels-tour-modal.png`: "Reach new Levels!" step 1 of 4 tour modal
