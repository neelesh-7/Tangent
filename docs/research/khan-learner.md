# Khan Academy — logged-in learner experience (research notes for Tangent)

Explored 2026-11-04 in the user's real Chrome, logged in (account about 5 days old, 8 courses picked, no prior activity). I only viewed pages. I submitted nothing, started nothing and changed no settings. Modals I opened (avatar picker, Edit Profile, Edit Courses) were closed without saving.
Desktop viewport was about 1463x746. I did not test mobile, because resizing the shared Chrome window would have disturbed the other explorers' tabs.
Screenshots: the extension's `save_to_disk` returned no file path and wrote no file, so `img/` has no Khan images from me. Visual details are described in words below.

While I was exploring, other explorers in the same account watched videos and opened exercises in *Calculus 1*. That gave me a useful look at how activity appears after it happens: progress rows, energy points going from 0 to 33 to 47, partially filled video icons and course-level rows. I note those below.

---

## 0. Global chrome: on every logged-in page

### Top nav (white bar; dark navy on course and content pages)
- Left: **Explore ▾** (mega-menu) and a **Search** box styled as a button.
- Centre: green-hexagon **Khan Academy** logo.
- Right: **Donate ↗** and **<Nickname> ▾** (account menu).

### "Streak and level" bar (second bar, on every learner page)
- Left headline: **"Start leveling up and building your weekly streak!"**
- A grey flame icon with a big **0** and **"week streak"** beside it. Hovering opens a popover with 3 rows, each with an icon:
  - ✏ "Reach proficient or higher on one new skill this week to build your streak."
  - 🔥 "You have not maintained your streak this week."
  - 📅 "This week ends on Monday, November 9 at 2:59 AM." (local time. The streak week runs Mon 12:00am to Sun 11:59pm Pacific.)
- A **▶ triangle button** ("View progress for all courses") opens a dropdown table with the columns **Course | Level | Skills Progress | Status**:
  - Empty state: **"No recent progress yet!"** / "Your latest progress will show up here."
  - After any activity in a course, a row appears even with no skills levelled. Example: "Calculus 1 | 1 | ▬ purple bar | 0 /1 skill | **Level up**". Rows are listed per course; the help article says it shows the **4 most recent courses**. "Level up" links straight to that course's next skill.
  - Footer link: "Find out more about streaks and how leveling up works. ↗" (help center).
- **"Level 1 ⓘ"** with a thin purple progress bar and **"0 /1 skill"**. The ⓘ popover says:
  - "**Level 1 in total**"
  - "Reach proficient or higher on different skills to level up."
  - "You have completed 0 out of 1 skill in this level."
  - "Find out more about how leveling up works. ↗"
- On course, unit and exercise pages a blue **"Level up →"** button is added at the right. It is a deep link to the *next suggested exercise* in that course, for example `/math/integral-calculus/.../e/area-under-a-rate-function-equals-net-change`. It is one click from anywhere in the course to "the thing you should do next".

**Level maths** (help article "How do Course Levels work?"):
- 1 skill point for each skill brought to Proficient or higher.
- Level *n* needs *n* points to reach level *n+1*: Level 1→2 needs 1, 2→3 needs 2, 10→11 needs 10.
- Each course has its own level, and the header can also show a "total" level across all courses.
- Levelling a skill *down* from Proficient takes the point away.
- Quizzes and tests can award several points at once.
- Example sizes: a course with 17 skills has about 6 levels; one with 88 skills has about 13.
- A course is "marked complete" when every skill is Proficient.

### Account menu (click the name)
- **Notifications ›**. This slides in a sub-panel with a back arrow. Empty state: **"No notifications. You can get back to learning!"**
- **Learner home** (`/?learn=1`, which redirects to `/profile/me/`)
- **Settings** (`/settings/account`)
- **Help** (Zendesk help center)
- **Log out**

### Explore mega-menu
- A two-pane menu: categories on the left, courses on the right. The placeholder before you pick a category says "Select a category to view its courses".
- Categories: Math: Pre-K – 8th grade · **Math: High school & college** · Math: Multiple grades · Math: Essentials · Math: Get ready courses · Test prep · English language arts (ELA) · Science · Social studies · Computing · Economics · Life skills · Partner courses.
- *Math: High school & college* contains: Algebra 1, Geometry, Algebra 2, Trigonometry, Precalculus, High school statistics, AP®/College Statistics, AP®/College Precalculus **NEW** (pill badge), AP®/College Calculus AB, AP®/College Calculus BC, Multivariable calculus, Differential equations, Linear algebra, See all Math.
- *Get ready courses*: "Get ready for 3rd grade" through "Get ready for 8th grade", then Get ready for Algebra 1, Geometry, Algebra 2, Precalculus, **AP® Calculus** and AP® Statistics. These are prerequisite-review courses, a good idea for Tangent (see the end).

### Search (`/search?page_search_query=chain+rule`)
- Clicking Search replaces the nav with a full-width input ("Search for courses, skills, and videos") and an ✕. There is **no type-ahead**: you press Enter to get results.
- The results page has a big input plus a blue **Search** button, and the links "Not seeing what you're looking for? See our Google-powered results" and "Searching for a computer program? Browse Projects".
- Left filter panel, **"Refine your search"**:
  - CONTENT TYPE: Article, Exercise, Video, Courses/Units/Lessons, AI Activities
  - DOMAIN: Math, Science, …
- Results come **10 per page**, with "Page 1 · Next". Each result card has:
  - a type label (EXERCISE / VIDEO / ARTICLE) and an icon (pencil, play or document);
  - the course in caps on the right (e.g. "AP®/COLLEGE CALCULUS AB");
  - a blue title and a 1–3 line description.
- Example "chain rule" results: Chain rule with tables (exercise), Chain rule intro (exercise), Using the chain rule (video), Chain rule (article), Chain rule capstone, Multivariable chain rule…

---

## 1. Profile / learner home: `/profile/me/` (also what `/` shows when logged in)

### Layout
- A grey profile header band:
  - avatar (a "Blobby" cartoon by default) and the **nickname** in large bold;
  - "Pick a username · Add your bio" (underlined links that open Edit Profile);
  - an **Edit Profile** outline button on the right;
  - below it, a teal **energy-points chip** (e.g. "47") and six tiny badge-tier icons, each with a count (0 0 0 0 0 0).
- Left sidebar:
  - "My stuff": **Courses**
  - "My account": **Progress**, **Profile**, **Teachers**
  - The active item has a light-grey background and blue text.
- Main panel, **"My profile"**, a 2-column card grid:
  - **Showcase**: 5 empty shield outlines (the "badge display case"; clicking edits it). Below them, **User Statistics**: Date joined "5 days ago" · Energy points earned [chip] · Videos completed 0.
  - **Badge Counts · View all**: 6 tiles (Challenge Patches, Black Hole, Sun, Earth, Moon, Meteorite), each with a count above it. Link: "Check for new badges and avatars" (a manual re-check. I did not click it.)
  - **Discussion · View all**: "This user doesn't have any discussion activity yet."
  - **Projects · View all**: an orange mascot, "You don't have any projects yet.", a blue **Learn programming** button and a "Create a new program" outline button.
- There is **no "Recently completed" or "Up next" feed on the learner home**. Recommendations live in the course pages ("Up next for you") and in the Level up button.

### Avatar picker (click the avatar)
- Modal **"Select your avatar"** with a "Preview avatar" pane on the left and a scrolling grid of cartoon characters: Blobby, Area 52, Eggleston, Scuttlebug, Boggle, Sneak Peak, Stelly, Cacteye…
- Locked avatars show their unlock rule. Examples: "Earn 10,000 energy points" (Spunky Sam, Marcimus, Mr. Pink, Pants, Old Spice Man), "Earn 50,000 energy points" (Amelia, Johnny, Orange Juice Squid, Purple Pi), "Make a spin-off of any scratchpad" (Winston), "Create a program from scratch" (Hopper).
- The help center says many avatars "evolve" as you earn more points.
- Blue **Save changes** button.

### Edit Profile modal
- **Nickname**: "This is how your name will appear around Khan Academy, and how your friends and coaches will recognize you."
- **Username**: "Your username will appear in your Khan Academy address. http://www.khanacademy.org/profile/"
- **Bio**: placeholder "Tell the Khan Academy community about yourself in 160 characters or less. Who are you? How are you using Khan Academy?" with a live counter, "160 characters left".
- Footnote: "🌐 Anyone can see your username, avatar, and bio."
- Buttons: **Cancel** and **Save changes** (greyed out until something changes).

### Badges page: `/profile/<id>/badges`
- "< Profile" back link and an H1 **Badges**.
- A row of 6 big round tier icons with labels, then each tier listed as a 3-column grid of cards. Each card has an icon, a name and an italic one-line rule. Some cards have a blue energy-point reward chip in the corner (e.g. "100", "1000", "30000").
- Tier copy, from rarest to most common:
  - **Black Hole**: "legendary and unknown… the rarest". Many entries show "???".
  - **Sun**: "epic". Mastery 100/150/200/300/350/400 unique skills, plus long-streak badges.
  - **Earth**: "rare". Mastery 50 skills, 3–4-year membership, 25+/50+-vote answers, donor badges.
  - **Moon**: "uncommon". Mastery 15/25 skills, "Watch 1 hour of video in a single topic", 100k/250k points, 2-year membership, plus streak badges Spark/Flame/Torch/Bonfire ("over 1 month / 2 months / 3 months / half a year") and level badges Ripple (Level 10, 45 skills), Wave (Level 15, 105 skills), Torrent (Level 25, 300 skills).
  - **Meteorite**: "common and easy to earn when just getting started".
    - Just Getting Started: mastery in 3 skills (+100)
    - Making Progress: 7 skills (+1000)
    - Nice Listener / Great Listener: 15 / 30 min of video in one topic
    - Act I Scene I: 20 min of video
    - **Nice Streak**: "Correctly answer 20 problems in a row in a single skill"
    - Cypress: 1-year member
    - Ten to the Fourth: 10,000 points
    - Droplet: Level 5, 10 skills
  - **Challenge Patches**: course and tutorial completion (mostly programming).
- Takeaway: badges reward 4 things: **mastery counts, streak length, video minutes and longevity**.

### Discussion page: `/profile/<id>/discussion`
- **"My discussions"**: "Shows your participation in community discussions."
- Tabs: Summary · Questions · Answers · Comments · Tips & Thanks.
- Cards: Questions (0 total) "Ask questions underneath any video…", Answers (0 total), Comments, Tips & Thanks.
- Statistics: questions, votes, answers, flags raised, comments, tips and thanks.

---

## 2. My courses: `/profile/me/courses`
- H1 **"My courses"** with a blue **Edit Courses** button on the right.
- A **2-column grid of course cards**. Each card has:
  - the course name in bold and **"See all (17)"** (the unit count, linking to the course page);
  - its **first 5 units as a vertical "timeline"**: round teal unit icons joined by a thin grey vertical line, with the unit name as a blue link beside each one;
  - a blue **Start** button next to the first unit (it links to that unit);
  - a small grey **"Mastery unavailable"** label under units without mastery, such as "AP Precalculus test support".
- Courses on this account: Algebra 1 (17 units), Algebra 2 (12), AP®/College Precalculus (6), Get ready for Algebra 2 (6), High school geometry (9), Integral Calculus (5), Pre-algebra (15), Precalculus (10).
- The last tile is **"Add another course"**.
- Once there is progress, the card shows progress and the button changes. I could not observe this because every enrolled course was untouched.

### "Personalize Khan Academy" modal (Edit Courses / onboarding), 2 steps
- A light-blue mountain-illustration banner at the top, and a "Step 1 of 2 ●○" indicator at the bottom.
- **Step 1, "What grade are you in?"**, subtitle "We'll gather the right lessons for you". Three radio columns:
  - Primary / Elementary: Kindergarten / Year 0 … Grade 6 / Year 6
  - Secondary / High school: Grade 7 / Year 7 … **Grade 12 / Year 12** (the one selected)
  - University / Adult learner: 1st–4th year university, Graduate studies, Adult learner, Other
  - Button: **Continue**
- **Step 2, "What courses can we help you learn?"**, subtitle "Choose 4–5 and we'll gather the right lessons for you."
  - Checkbox grids grouped by subject: Math "See all (53)", Science "See all (18)", …
  - Footer: "Back" and a primary button whose label counts your picks live: **"Continue with 8 courses"**.
- A quick, friendly 2-question onboarding with no typing. Tangent only has one course to start with, so it barely needs this. It is relevant later for "I'm in MCV4U / 1st-year engineering".

---

## 3. Progress: `/profile/me/progress` (the activity log)
- H1 **"My progress"** with a small **"Learn more."** link to the help center. Sub-line: **"Latest activity may take 10 mins to show below."** In practice the delay was real: activity appeared minutes later.
- Three dropdown filters in a row:
  - Date: **Today · This week (default) · Last 30 days · Custom range**
  - Content: **All content · Course mastery goals**
  - Activity type: **Exercises · Videos · Articles · Quizzes · Unit tests · Course challenges · Mastery challenges · Khanmigo activities · Writing Coach · All activities**
- To the right of the filters, two big numbers: **"1 exercise min"** and **"3 total learning min"**.
- Empty state: a grey box with **"No progress yet!"** / "When we see some activity, progress will show up here."
- Table, once there was activity. Columns: **ACTIVITY | DATE | LEVEL | CHANGE | CORRECT/TOTAL PROBLEMS | TIME (MIN)**.
  - Each row has a type icon (pencil = exercise, document = article, ▷ = video), the bold item title with the course name in small grey text underneath, and a timestamp such as "Nov 04, 2026 at 5:07 PM".
  - LEVEL and CHANGE show the mastery level after the activity and the up/down movement (e.g. Familiar → Proficient). They are "–" for videos, articles and unfinished exercises.
  - Correct/total shows e.g. "3/4".
  - Time is in whole minutes. Merely opening an exercise logged "1" exercise minute.
- The help article explains that "Mastery movement" on quizzes and tests can level up **prerequisite** skills too, "which is why you sometimes see more skills leveled than questions answered".

---

## 4. Teachers: `/profile/me/teachers` (view only)
- H1 **"My teachers and tutors"**. Warning line: **"Teachers have access to all of your Khan Academy data."** Top right: "Your student id is kaid_…".
- **Join a class**: blue **Enter a class code** button.
- **Add a teacher**: "Enter your teacher's email address:" field with an **Add a teacher** button (disabled until text is entered).
- **Your teachers**: "You have no coaches! Why not try adding one?"
- Assignment and class areas don't exist for a learner with no class. Elsewhere in Khan, assignments appear as "assigned" badges on content, and email settings include "New assignment notifications".

---

## 5. Settings: `/settings/account` and `/settings/email`
Two tabs: **Account | Email**. Account is one long column of cards, each with its own **Save changes** button. Several say "Saving changes will reload the page."

- **Basics**:
  - Name (same helper text as Nickname)
  - Username
  - Birthdate (Month and Year dropdowns only, no day)
  - Primary Language
- **Video**: "Customize how videos play during your lessons." Toggles for **Mute videos** and **Show captions**; **Playback speed** dropdown (Normal).
- **Password**:
  - "Creating a password allows you to log in with your Khan Academy username and password."
  - New password: "Must be at least 8 characters long and can't be a commonly used password." Plus a Re-enter field.
  - Button: **Create password**
  - This account was created through Google, so it has *no* password yet. Username + password is an optional add-on here too.
- **Linked accounts**:
  - "These linked accounts can be used to log in to Khan Academy"
  - Google (connected, shown with the email and a Disconnect button), Facebook, Apple, Microsoft (each "Connect with …"), Email
  - "Connect another email"
- **Security**: "Enabling two-factor authentication adds an extra layer of security by asking you to input a six digit code from an authenticator app…" with an **Enable two-factor authentication** button.
- **Accessibility**: "Choose options that support how you see, hear, or interact with content." Checkboxes: **Hide visually-dependent content · Reduce motion and animations · Remove color from videos · Mute sound effects**.
- **Roles**: "I am using Khan Academy as a:" Learner ("Learner mode is enabled for all users!"), Teacher/Coach, Parent. Also "Which page do you want as your homepage?" with a dropdown (Learner).
- **Public profile information**: Bio (160 chars); **Visibility**: "Who can see the Showcase and Badge Counts sections on your profile?" (Coaches).
- **Delete account**: a "Delete your account" link.
- **Email tab**:
  - General: "Occasionally we'll send you email that we think you'll appreciate…" Toggle **Receive email from Khan Academy** (ON by default) and a "Send email to" address picker.
  - **Notifications** toggles: "Answer posted to your question", "New assignment notifications", **"Notifications related to streaks"**. These are the nudge-back emails, and they are on by default.
  - **Newsletters**: "Learning Resources & Updates", "Opportunities to support" (fundraising).

---

## 6. Course page (logged in), e.g. `/math/integral-calculus` or `/math/differential-calculus`
Enrolled and non-enrolled courses look the same. There is no "add to my courses" prompt.

### Left sidebar (sticky)
- Course icon and name, "5 UNITS".
- A list of units: small caps "UNIT 1" above the name. The current one is highlighted with a blue left border.
- At the bottom, a **COURSE CHALLENGE** card (book icon): "Test your knowledge of the skills in this course." with a "Start Course challenge" link.

### Main column
- Breadcrumb "🏠 · Math", H1 course title, **"97 skills ⓘ"**. The tooltip reads: **"0 of 97 skills to Proficient or higher.** This shows your progress toward completing the course. Reach Proficient or higher in every skill to finish."
- **Mastery legend**, a row of small squares:
  - **Mastered**: dark purple with a white crown
  - **Proficient**: light purple
  - **Familiar**: orange outline, half filled
  - **Attempted**: orange outline, empty
  - **Not started**: grey outline
  - **⚡ Quiz** and **★ Unit test**
- **The skill grid**: the signature component. A two-column block, one row-group per unit ("Unit 1", "Unit 2", …).
  - Each skill is a ~14px rounded square, filled according to the legend.
  - A ⚡ marks where each quiz falls in sequence, and a ★ marks the unit test at the end of the unit.
  - The current unit's block has a pale blue background and a sparkle label **"✦ UP NEXT FOR YOU!"**; the next skill's square has a blue focus ring.
  - Hovering a square shows its name and state: **"Exercise: Accumulation of change / Not started"**.
  - Hovering ⚡ shows **"Quiz 1: 7 questions — Practice what you've learned and level up your skills!"**
  - Hovering ★ shows **"Unit test: 37 questions — Level up on all the skills in this unit"**. That is one question per skill: Unit 1 had 37 skills and a 37-question test.
  - The screen reader text for each square is "Skill name: unfamiliar".
  - The course challenge card is repeated under the grid.
- An **intro block**: centred heading "A brief introduction to integral calculus", 1 paragraph, a **Start learning** outline button. The Differential Calculus intro also has a video thumbnail on the right.
- **Unit cards**: one per unit, stacked.
  - The first card has a blue top border and the header "**Up next for you:** Unit 1: Integrals", with "**Unit mastery: 0% ⓘ**" on the right. Tooltip: "0 of 37 skills to Proficient or higher. This shows your progress toward completing the unit. Reach Proficient or higher in every skill to finish."
  - The body is a 2-column list of lessons. Each lesson is a bold heading followed by its items, each with a type icon: **▷ video**, **document = article**, **pencil = exercise**.
  - The footer has a "Get started" button.

### How progress shows on the item icons
Seen on Calculus 1 after other explorers' activity:
- A **partly watched video** gets a thin blue bar under its ▷ icon, filled in proportion to how much was watched.
- A **completed article** gets a blue ✓ badge on the corner of its icon and a full blue underline.
- Unvisited items have plain outline icons.

---

## 7. Unit page, e.g. `/math/integral-calculus/ic-diff-eq`
- Header:
  - breadcrumb "Math · Integral Calculus"
  - H1 **"Unit 2: Differential equations"** and "13 skills ⓘ"
  - the same legend, and the unit's skill strip (13 squares plus ⚡ and ★)
- **"About this unit"** card: 1–2 sentences ("Differential equations are equations that include both a function and its derivative… For example, y=y' is a differential equation…").
- Then one **lesson card** per lesson. Each card has the lesson title (H2) and 2 columns:
  - **Learn**: a list of ▷ videos and article icons. Each opens in a modal; the screen reader says "(Opens a modal)".
  - **Practice**: one or more grey exercise tiles. Each tile shows the exercise name in bold, **"Get 3 of 4 questions to level up!"**, a button, and the mastery state ("Not started") in a right-hand cell.
  - The *recommended* tile gets a blue top border, the label **"Up next for you:"** and a solid blue **Start** button. Other tiles have an outline **Practice** button.
- **Quiz cards** sit between lessons: "Quiz 1" in small text, "**Level up on the above skills and collect up to 400 Mastery points**", a **Start quiz** outline button, and a cute robot-in-a-box illustration on a dotted background.
  - Quiz 2 (8 skills) says "up to **640** Mastery points".
  - So a quiz is worth 80 per skill.
- **Unit test card**: "**Level up on all the skills in this unit and collect up to 1,300 Mastery points!**" with a **Start Unit test** button. That is 100 per skill for 13 skills.
- The same sticky left sidebar (course and units, plus the Course challenge card).

## 8. Exercise landing (just opened, nothing started)
`/…/e/power-rule-intro`
- The left panel is the lesson playlist:
  - header "COURSE: CALCULUS 1 > UNIT 2" and "Lesson 6: Power rule", with ‹ › prev/next arrows
  - the lesson's items as rows, each with a type icon, a title and a "Not started" status
  - the current item is highlighted with a blue left bar
  - a collapse button, "Close content list"
- The main panel has the title "Power rule (positive integer powers)" and share links **Microsoft Teams ↗** / **Share link**.
- Below that is a big royal-blue splash card: **"Ready to practice?" / "Okay, show us what you can do!" / "4 questions"**, with friendly blob characters at the bottom.
- Bottom-right: a blue **Let's go** button. I did not press it.

---

## 9. Mastery rules (from the official help center), numbers to copy or adapt

| Level | How you get there |
|---|---|
| Not started | never tried |
| Attempted | < 70% correct on an exercise (or missed questions on it in a mixed assessment while Not started/Familiar) |
| Familiar | 70–99% correct on an exercise; or correct on it in a mixed assessment from Attempted/Not started; or **missed it while Proficient (level down)** |
| Proficient | **100% on an exercise** (4/4); or correct in a mixed assessment while Familiar; or missed it while Mastered |
| Mastered | **only** by getting it right again on a *mixed-skill* assessment (quiz, unit test, course challenge or mastery challenge) while already Proficient |

- **Exercise = 4 questions** ("Get 3 of 4 questions to level up!").
- **Bonus question**: if you finish with exactly 1 wrong, you're offered a "Bonus question". Getting it right erases the miss and gives you Proficient. Skipping it counts as wrong. You must answer or skip it, or the exercise doesn't count.
- **Mastery % (new calculation)** = skills at Proficient or Mastered ÷ total skills. Example: 5 of 20 = 25%. Familiar counts for 0. The UI phrase is "**X of Y skills to Proficient or higher**". The quiz and unit-test cards still advertise "Mastery points" (80 per skill on a quiz, 100 per skill on a unit test), which is a leftover of the older points system.
- **Mastery Challenge**: personalised spaced review.
  - Unlocks once you have ≥3 skills Familiar, ≥1 skill Proficient, and 12 h have passed since the last one.
  - Always **6 questions covering 3 skills, 2 each**. Both right = level up, both wrong = level down, split = stays the same.
  - Questions are shuffled.
  - You have 12 h to finish one, and only 1 per 12 h.
  - It appears on the course page.
- **Course challenge**: a mixed test of the whole course, which can jump many skills at once. Unit test = 1 question per skill in the unit. Quiz = about 1 question per skill covered (7 questions for 7 skills).
- After any activity there is a summary of "which skills leveled up, leveled down, or remained the same" and "recommended lessons based on your performance". This is the "personalised from mistakes" loop.
- **Energy points** "measure effort… not a measure of mastery". They are earned for videos, practice problems and completing tasks. The header chip updates in near real time (0 → 33 → 47 while others watched videos and read articles).
- **Gems** exist only in the teacher-assigned "Khan Academy Reimagined" mode:
  - 10 gems per skill brought to Proficient
  - +5 for Proficient → Mastered on a unit test
  - +10 for finishing an assigned unit
  - +1 for a daily mission, +5 for a weekly mission
  - Gems never get taken away. They pool toward a class reward the teacher picks.

## 10. How progress persists and how users are nudged back
- **Persistence**: everything is server-side on the account and works across devices. The activity log lags by up to ~10 min ("Latest activity may take 10 mins to show below"). The header chips (energy points) and the item icons (partial video bar, article ✓) update quickly. Video watch position is tracked; the partial bar implies resume support.
- **Weekly streak, not a daily one**: you keep the streak by getting ≥1 *new* skill to Proficient each Mon–Sun week, Pacific time. The popover counts down to the deadline ("This week ends on Monday, November 9 at 2:59 AM").
- **Streak badges**: Spark (1 month), Flame (2 months), Torch (3 months), Bonfire (about 6 months), Furnace (about 1 year), Forge (about 1.5 years), Phoenix (about 2 years).
- **Level badges**: Droplet (L5), Ripple (L10), Wave (L15), Torrent (L25), Cascade (L50), Tempest (L75), Maelstrom (L100).
- **Emails**: "Notifications related to streaks" and the marketing toggles are ON by default. There is also a "New assignment notifications" toggle.
- **The constant header nudge**: "Start leveling up and building your weekly streak!", the 0-streak flame and the "Level 1, 0/1 skill" bar appear on *every* page. On a fresh account this is a lot of empty-state pressure.
- **"Up next for you"**: it is everywhere — the skill grid label, the unit card header, the blue-bordered exercise tile and the "Level up →" button. It always points at a single next action.
- **Notifications panel**: in-app, inside the account menu.
- **Mastery Challenges**: they bring you back for spaced review on a 12-h cooldown.

## 11. Khanmigo entry points (described, not used)
- This account has no Khanmigo plan, so there is **no Khanmigo dropdown in the nav** and no chat icon appeared on the content pages I saw.
- Per the help center, with a plan you get:
  - a Khanmigo dropdown at top right (Learner activities / Parent tools / Teacher tools / My documents);
  - a **Khanmigo bubble at the bottom-right of content pages** that opens a chat;
  - Learner-home links to Activities, Chat history and Settings.
- It is **disabled on quizzes, unit tests, course challenges and mastery challenges** ("designed to test your knowledge without additional help").
- `/khan-labs` redirects to the marketing site **khanmigo.ai**: "Khanmigo challenges you to think critically… without giving you direct answers". The FAQ includes "Why is a payment required…?", so it is paid for learners and parents and free for teachers. It shows a cookie banner (left alone).
- Progress filters include "Khanmigo activities" and "Writing Coach" as activity types.

---

## 12. What makes it good vs. annoying (my judgement)

**Good**
- The **skill-grid mastery map** shows the whole course in one screen. You can see where you are and what's left, and the tooltips give exact counts. Mastery reads as "X of Y skills" plus a %, never vague.
- **"Up next for you"** removes decision fatigue. There is always exactly one highlighted next exercise, and "Level up →" deep-links to it from anywhere.
- **4-question exercises** with a clear pass bar ("3 of 4 to level up", 4/4 for Proficient) and a **bonus question** that forgives one slip.
- **Mixed-skill assessments are the only path to "Mastered"**, so mastery really means retained knowledge. The spaced-repetition **Mastery Challenge** (6 questions, 3 skills, 12-h cooldown) is clever.
- The **weekly** (not daily) streak with a visible deadline is achievable for a student and less guilt-inducing.
- The activity log has clean filters and shows correct/total, level change and minutes per activity: honest feedback.
- Each unit card's **Learn | Practice** split shows "watch these, then prove it here".
- Accessibility settings (reduce motion, hide visually-dependent content, mute sounds) and video defaults (captions, speed).

**Annoying**
- The header bar's empty-state nagging ("0 week streak", "Level 1, 0/1 skill") on every page, even the profile and settings.
- Three overlapping point systems: energy points, mastery points and skill points/levels, plus gems in Reimagined. The quiz cards still say "Mastery points" even though mastery % no longer uses points. It is confusing.
- The learner home is a social or programming profile (showcase, discussion, projects), not a study dashboard. There is no "continue where you left off" and no recent items. You have to dig into a course.
- Badges are mostly programming- or community-oriented and the rarest ones are "???". Little of it is relevant to a calc student.
- The activity log lags by up to 10 min.
- Search has no type-ahead.
- The "Personalize" modal asks for 4–5 courses.
- Defaults lean towards sending email: marketing and fundraising emails are on, and the account is tied to Google or an email address.
- The teacher page warns "Teachers have access to all of your Khan Academy data."

---

## 13. Tangent: copy / adapt / skip (given the rules: no sign-up wall, local-first progress, optional username+password, method-faithful solutions, mobile-first)

### Copy
1. **The five mastery states, with Khan's exact rules.**
   - States: Not started → Attempted (<70%) → Familiar (70–99%) → Proficient (100%) → Mastered.
   - Mastered can only be earned on a mixed quiz or test. Allow level-down on a miss.
   - Same colour language: grey outline, orange-outline empty, orange half-filled, light purple, dark purple with a crown. Or Tangent's own palette with the same *fill-progression* metaphor.
2. **Mastery % = skills at Proficient or above ÷ total skills**, always shown as **"X of Y skills to Proficient"** plus a %, at course and unit level.
3. **The course skill-grid** (one square per skill, ⚡ for quizzes, ★ for unit tests, hover or tap for "Exercise: Name / Not started"). On mobile it becomes one row per unit that wraps. This is the single best progress visual.
4. **"Up next for you"**: one highlighted next exercise per course and unit, plus a persistent **"Continue →" / "Level up →"** button that deep-links to it.
5. **Exercise = 4 questions, "Get 3 of 4 questions to level up!"**, plus the **bonus-question** rule after exactly 1 miss.
6. **Unit page anatomy**:
   - "About this unit"
   - lesson cards with **Learn** (our teacher's videos and notes) on the left and **Practice** tiles on the right (tile: name, "Get 3 of 4…", Start/Practice button, status cell)
   - quiz cards between lessons, with the question count shown up front ("Quiz 1: 7 questions")
   - a unit test at the end (1 question per skill)
7. **Item icons that fill in**: a partial blue bar under a video icon for watch %, and a ✓ badge for completed notes. Easy to do from localStorage.
8. **Activity log** with Today / This week / Last 30 days and a type filter. Columns: Activity, Date, Level, Change, Correct/total, Time. Show "exercise min" and "total learning min". Tangent can show it **instantly**, because there is no 10-min lag when it is local.
9. **Post-activity summary**: "skills leveled up / down / same", plus recommended lessons (the "personalised from mistakes" loop). For Tangent, link to the exact timestamp in our teacher's video that covers the missed step.
10. **Weekly streak with a visible deadline** ("Get 1 new skill to Proficient by Sunday 11:59 pm"). It is gentler than a daily streak, which suits students. Use the student's local time zone, not Pacific.
11. **Accessibility toggles**: reduce motion, mute sound effects, captions on by default, playback speed.

### Adapt
- **Spaced review "Mastery Challenge"**: keep the mechanics (6 questions, 3 previously practiced skills, 2 each, ±1 level). Unlock it the same way (≥3 Familiar, ≥1 Proficient). Run it client-side from local history. This is Tangent's "personalised questions from mistakes", built from skills you missed or haven't reviewed in a while. Use a lighter cooldown, e.g. 1 a day, or allow more before exams.
- **Course challenge** → "**Test out**" or "**Exam prep**": a mixed test across MCV4U that can jump many skills at once. A timed variant could double as the "timed quiz". Show the question count and time limit up front, like Khan shows "7 questions".
- **Levels**: Khan's triangular level curve (level *n* needs *n* skills) is cute but redundant next to mastery %. Either drop it, or keep a single "X / Y skills" bar per course in the header.
- **Header bar**: keep *one* compact progress strip (streak, course %, Continue button), but **hide it until the user has done something** to avoid Khan's empty-state nagging. On mobile, collapse it into the bottom nav or a small pill.
- **"Get ready for…" prerequisite courses** → a small "**Get ready for MCV4U**" review unit (functions, trig, exponent laws) that feeds the mastery-challenge pool.
- **Onboarding**: replace the 2-step "Personalize" modal with *nothing*. Land straight on the course. Offer an optional "Which course/teacher?" chip only once there are multiple courses (university courses later).
- **Optional account**: Khan shows that username + password can be an *add-on* to an existing profile ("Creating a password allows you to log in with your username and password"; min 8 chars, rejects common passwords). For Tangent: the local profile exists first; "Save my progress" sets a username + password and syncs local progress up. No email, no birthdate, no 2FA, no linked accounts.
- **Profile**: replace Khan's showcase, discussion and projects page with a **study dashboard**: Continue, course % ring, the weak skills list, recent activity and the streak.
- **Teacher tools (later)**: the class-code join ("Enter a class code") is the right low-friction pattern. Be explicit about what a teacher can see. Khan says "Teachers have access to all of your Khan Academy data", which is blunt. Tangent should show a scoped list instead.

### Skip
- Energy points, avatars and their unlocks, the badge zoo (Black Hole, Sun, …), the showcase case, discussions, voting, flags, projects, gems and class rewards. That is too many currencies and off-mission for "straight to the point".
- Email notifications and newsletters (rule 2: no email at all). Use the in-app nudge only, e.g. "Your weekly streak ends Sunday".
- Account linking (Google, Facebook, Apple, Microsoft), birthdate, primary language, 2FA, roles and homepage pickers. If anything is needed, it becomes a tiny on-device settings sheet with Video (captions, speed), Accessibility and Reset progress.
- The 10-minute activity lag, and search without type-ahead. Tangent's catalogue is small, so search should be instant client-side.
- Paid AI tutor gating (Khanmigo). If Tangent ever adds AI help, it must follow the "method from our teacher's videos" rule and stay off quizzes and tests, as Khan does.
