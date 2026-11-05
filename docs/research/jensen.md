# jensenmath.ca: research notes for Tangent

Explored 2026-11-04 in the Chrome extension (read-only, no forms submitted), plus HEAD requests, YouTube oEmbed and watch-page metadata for video titles, lengths and descriptions, and a few PDFs opened and measured with Poppler. The focus is **MCV4U (Grade 12 Calculus & Vectors)**. MHF4U and the other courses were checked only to confirm the pattern.

---

## 0. Summary

- **What it is:** one teacher, Trevor Jensen (Ontario), on a Squarespace site. Every course follows the same pattern: **Course page, then Unit page, then Lesson block.** A lesson block always has the same 4 PDF links (blank note, solved note, worksheet, worksheet solutions) and 1–4 embedded YouTube videos. Below the lessons, each unit page has an "Other Unit Materials" grid: lesson package, workbook, review, and their solutions. Each course ends with a "Full Course Review" page that has a practice exam.
- **Why it feels straight to the point:** there's no account, no sign-up prompt, no cookie wall, no ads, no paywall and no interactivity. From the homepage, a PDF is **3 clicks** away (Home, then Course, then Unit, then PDF link). Labels never change, so once you've used one lesson you know how every lesson works.
- **The key mechanism, relevant to Tangent rule (3):** the video **is the teacher filling in the blank lesson note**. The YouTube chapters match the note's sections exactly. For MCV4U L1 the chapters are Newton's Quotient Review, Basic Derivative Rules, then Examples 1, 2, 3 and 4, which is the PDF's structure. Worked solutions use the same method because they come from the same person and the same document.
- **What's bad about it:**
  - Everything is a PDF, with nothing native or searchable.
  - Worksheet solutions are **scanned handwriting with no text layer**.
  - There's no search, no breadcrumbs and no next/previous links.
  - URL slugs are junk (`/new-home-page-1-1-2-1-1`).
  - There are 3 conflicting numbering schemes (site lesson number, PDF file number, textbook section number in video titles).
  - Each unit page loads 13–14 YouTube iframes up front.
  - On mobile the unit page is a very long column of video embeds.
  - There's no feedback, progress, quizzes or practice beyond the PDFs.
- **For Tangent:** copy the structure and the 4-slot lesson pattern. Rebuild it as native, mobile-first HTML with instant-feedback practice that links each step back to the matching video timestamp and note example. Skip the Squarespace presentation.

---

## 1. Site inventory (whole site)

| Page | URL | What's on it |
|---|---|---|
| Home | `/` | Announcement bar, hero text, "Math Videos Based on Topic" promo with 1 embedded video, then 9 course rows |
| Topic videos | `/fun-videos` (page title "Fun Videos", heading "MATH VIDEOS") | **46 embedded YouTube videos on one page**: "Top 10 Must Knows" series (Calculus, Trig, Derivatives, Limits, Vectors, Integrals…), "…that keep getting harder" series, puzzles, "Is ChatGPT good at math?", digits of e/π songs. Only 1 link: "Click Here for Copy of Questions" (Factoring 100 Polynomials). |
| Grade 9 (new) MTH1W | `/grade-9-new` | 9 units + "Coding Activities". Unit slugs like `/math9-unit-1-2-1-1-1-1-1-1`. The Unit 1 `<title>` says "Polynomial Expressions" but the page content is "Number Sense" (stale SEO title). |
| Grade 9 (old) MPM1D | `/new-home-page-1-1` | Legacy course, still listed |
| Grade 10 MPM2D | `/new-home-page-1-1-1` | n/a (not opened) |
| Grade 11 MCR3U | `/new-home-page-1-1-2` | 7 units (Functions, Rational Expressions, Transformations, Exponential Functions, Trig Geometry, Trig Functions, Discrete Functions) + Full Course Review |
| Grade 12 MHF4U | `/new-home-page-1-1-2-1` | 7 units (Polynomial Functions, Factor Theorem, Logarithmic Functions, Trig in Radians, Trig Identities & Equations, Rates of Change, Rational Functions) + Full Course Review |
| **Grade 12 MCV4U** | `/new-home-page-1-1-2-1-1` (page title "Grade 12 Calc Home") | 6 units + Full Course Review (see §3) |
| Grade 12 MDM4U | `/new-home-page-1-1-2-1-1-1` | 5 units + "Full Course Review and Project" |
| University Calculus | `/university-calculus` | **Video-only** (16 embeds, no PDFs): Epsilon-Delta Definition of a Limit, Limits from a Graph, Limits from an Equation, Limits at Infinity & Infinite Limits, L'Hôpital's Rule (parts 1 and 2), Newton's Method, Riemann Sum, Limit of a Riemann Sum, 1st and 2nd FTC proofs, Definite Integrals, Indefinite Integrals, Basic Trig Integrals, Area Between 2 Curves, Net Change Theorem |
| Elementary Math | (no link) | Shows "(temporarily unavailable)" and is not clickable |
| About | `/about` | One paragraph: everything he made while teaching, free for students and teachers, "always updating… make suggestions" |
| Contact | `/contact` | "IF YOU WOULD LIKE TO CONTACT ME, PLEASE USE THE FORM BELOW". Squarespace form fields: First Name (required), Last Name (required), Email (required), Message (required), [Submit] |
| Donations | `/donations` | "CONTRIBUTE TO JENSENMATH.CA". A paragraph asking for support, a [Donate] button (Squarespace donation block), then a paragraph asking you to subscribe and a [YouTube Channel] button |
| YouTube | youtube.com/channel/UCZovC61jTNT1aQ_JDFoeZwQ | Header icon. The channel had **364K subscribers and 499 videos** when checked |

**Global chrome on every page:**
- Dismissible navy announcement bar: "New Video: CONIC SECTIONS - Top 10 Must Knows ×", linking to YouTube.
- Header: wordmark "JENSENMATH" on the left. On the right: "All courses · About · Contact · Donations" and a YouTube icon. "All courses" just goes to `/`.
- **No footer, no search box, no breadcrumbs, no sign-in, no cookie banner.** On mobile the nav becomes a 2-line hamburger that opens a full-screen white overlay: the 4 links in large centered serif type, a YouTube icon at the bottom, and an × to close (see `img/jensen-mobile-menu.png`).

**Visual style:**
- Squarespace template with fonts "Minerva Modern" (all-caps display serif) and "Anziano" (body serif).
- Navy text and buttons on alternating bands of white and warm light grey.
- Wavy navy section dividers.
- Course and unit "cards" are photos of chalkboards listing the topics (e.g. "Derivative Rules • Power rule • Product rule • Quotient rule").
- Buttons are outlined rectangles labelled "Click Here" or "Open".

The site looks calm and readable, but the decorative bands waste a lot of vertical space.

---

## 2. Page anatomy (how each level looks and behaves)

### Home (`img/jensen-home-desktop.png`, `img/jensen-home-mobile.png`)
- Hero box between two hairlines: "WELCOME TO JENSENMATH.CA / SCROLL DOWN TO FIND **FREE** MATERIAL FOR ALL HIGH SCHOOL MATH COURSES." ("FREE" is the only bold word.)
- Course rows alternate image-left and image-right. Each row has:
  - a chalkboard image
  - a big caps heading such as "GRADE 12 MATH"
  - a sub-line with the code and name, e.g. "MCV4U - Calculus & Vectors"
  - an outlined "Click Here" button
- Each row is about 450px tall on desktop. Nine rows means a lot of scrolling to reach a course.

### Course page (MCV4U) (`img/jensen-mcv4u-course-page.png`)
- Intro: "WELCOME TO GRADE 12 CALCULUS & VECTORS. CHOOSE YOUR UNIT BELOW."
- Then 7 bands: "UNIT 1 / DERIVATIVE RULES", "UNIT 2 / CURVE SKETCHING", "UNIT 3 / DERIVATIVE OF TRIG & EXPO", "UNIT 4 / GEOMETRIC VECTORS", "UNIT 5 / ALGEBRAIC VECTORS", "UNIT 6 / LINES & PLANES", "FULL COURSE REVIEW".
- Each band has a chalkboard thumbnail listing that unit's topics and a "Click Here" button.
- Nothing else: no progress indicator, no lesson counts, no time estimates.

### Unit page (e.g. `/math12calc-unit-1`) (`img/jensen-unit1-desktop.png`, `img/jensen-unit1-mobile.png`, `img/jensen-unit1-other-materials.png`)
- H1 "UNIT 1 - DERIVATIVE RULES" in a large grey band.
- **Lesson block, repeated:**
  - Heading "LESSON 1 - DERIVATIVES OF POLYNOMIAL FUNCTIONS".
  - Bulleted text links, always in this order with these exact labels:
    1. **Lesson**: blank student note (PDF)
    2. **Lesson Solutions**: the same note with answers typed in red (PDF)
    3. **Worksheet of Practice Problems** (PDF)
    4. **Worksheet Solutions**: scanned handwritten solutions (PDF)
  - The YouTube embed(s) sit to the right on desktop and below on mobile. One "full lesson" video, sometimes plus "PROOF of …" videos or several worked problems.
- **"UNIT REVIEW"** band (only Units 2 and 4): Practice Test, Review, Review Solutions, plus a "test solutions" video.
- **"OTHER UNIT MATERIALS"** band: a grid of label + outlined [Open] button. Visual order: Lesson Package, Lesson Solutions, Workbook, Workbook Solutions, then a second row with Review Questions and Review Solutions.
- **"Short video for …"** rows (Units 1–3): one-line caption on the left, video on the right. Examples: "Review of all derivative rules", "Short video for chain rule of derivatives."
- No "back to course", no "next unit", no footer. The desktop Unit 2 page is about **7,800px tall** with **13–14 YouTube iframes** (via Embedly), and none of them are lazy-loaded.
- Mobile: one column. About 600 device px of empty band above and below the unit title before Lesson 1, then each lesson is heading, 4 links, then 1–4 full-width 16:9 embeds. On a phone you scroll past roughly 8 video players to reach Lesson 5.

Note: I tried to save new browser screenshots, but this Chrome extension build didn't return file paths for `save_to_disk`. The PNGs in `img/jensen-*` were already captured earlier in this session. I added 4 new PDF page renders with Poppler (listed in §9).

### Course review page (`/math12-calc-review`) (`img/jensen-course-review-page.png`)
Heading: "GRADE 12 CALCULUS AND VECTORS REVIEW". Sections:
- **PRACTICE EXAM**: link "Practice Exam" (`MCV4U-Practice-Final-Exam.pdf`).
- **COURSE REVIEW**:
  - "Unit 1, 2, & 3 Review Questions" (the file is `Calculus-Midterm-Exam-Review-Jensen.pdf`)
  - "Solutions to units 1,2, & 3"
  - "Unit 4 Review Questions", "Unit 5 Review Questions", "Unit 6 Review Questions"
  - "Solutions to units 4,5, & 6"
- **5 videos:**
  - "Calculus & Vectors FINAL EXAM (Part 1 - Calculus)" 52:36
  - "…(part 2 - vectors)" 39:48
  - "All of Grade 12 Calculus in 1 Hour!!" parts 1–3: 27:57, 28:57, 22:48
- The practice exam has **no written solutions**. It's solved only in the two videos, which have per-question chapters (see §4).

---

## 3. Full MCV4U lesson list and resources

Resource slots per lesson: **L** = Lesson (blank note), **LS** = Lesson Solutions, **W** = Worksheet of Practice Problems, **WS** = Worksheet Solutions. Every MCV4U lesson has all 4. Durations come from YouTube and the titles are YouTube's.

### Unit 1: Derivative Rules (`/math12calc-unit-1`)
| # | Lesson (site label) | PDFs | Videos (title, length) |
|---|---|---|---|
| 1 | Derivatives of Polynomial Functions | L, LS, W, WS (`L1s/L1t/hw1s/hw1t-Derivative-of-Polynomial-Functions.pdf`) | "2.1 Derivatives of Polynomial Functions FULL LESSON" 39:38; "PROOF of Power Rule of Derivatives" 11:37 |
| 2 | Product Rule of Derivatives | L, LS, W, WS | "2.2 Product Rule of Differentiation FULL LESSON" 32:35; "PROOF of Product Rule" 7:56 |
| 3 | Displacement, Velocity & Acceleration | L, LS, W, WS | "2.3 Displacement, Velocity, & Acceleration (full lesson)" 45:33 |
| 4 | Quotient Rule of Derivatives | L, LS, W, WS | "**2.5** Quotient Rule of Differentiation (full lesson)" 26:48; "PROOF of Quotient Rule" 6:15 |
| 5 | Chain Rule | L, LS, W, WS | "**2.4** Chain Rule of Differentiation (full lesson)" 20:04 |
| 6 | Rates of Change Applications | L, LS, W, WS | "2.6 Rates of Change Applications (full lesson)" 32:00 |

- **Unit Review section:** none. The review is under Other Unit Materials.
- **Other Unit Materials:**
  - Lesson Package (`CALC-chapter-1-lessons-STUDENT.pdf`, 24 pp, 2.3 MB)
  - Lesson Solutions (`…-TEACHER.pdf`)
  - Review Questions (`Unit-1-Pretest-Review-Derivative-Rules.pdf`, 9 pp, 15 questions)
  - Workbook (`CALC-chapter-1-workbook-STUDENT.pdf`, 28 pp, 2.2 MB)
  - Review Solutions (`Unit-1-pretest-review-SOLUTIONS.pdf`, 10 pp, handwritten)
  - Workbook Solutions (2.4 MB)
- **Short videos:**
  - Review of all Derivative Rules 21:18
  - Derivatives of Polynomial Functions 11:07
  - Product Rule 8:53
  - Quotient Rule 10:20
  - Chain Rule 14:24

### Unit 2: Curve Sketching (`/math12calc-unit-2`)
| # | Lesson | PDFs | Videos |
|---|---|---|---|
| 1 | Increasing vs. Decreasing | L, LS, W, WS | "3.1 - Increasing/Decreasing Based on Value of Derivative" 42:25 |
| 2 | Local & Absolute Max/Min | L, LS, W, WS | "3.2 - Local & Absolute MAX & MIN Points (full lesson)" 24:48 |
| 3 | 2nd Derivative and Concavity | L, LS, W, WS | "3.3 - 2nd Derivative & Concavity (full lesson)" 37:23 |
| 4 | Rational Functions | L, LS, W, WS | "3.4 Rational Functions (full lesson)" 38:49 |
| 5 | Curve Sketching | L, LS, W, WS | "Curve Sketching Polynomial Functions" 15:35; "Curve Sketching Rational Functions" 25:05 |
| 6 | Optimization | L, LS, W, WS | "3.6 Optimization Problem #1" 12:05, "#2" 14:27, "#3" 11:33, "3.6 OPTIMIZATION - Max area of rectangle" 9:09 |

- **Unit Review:**
  - Practice Test (`Calc-Unit-2-Test-curve-sketching-V1d-mar-24.pdf`, 5 pp)
  - Review (`Unit-2-Pretest-curve-sketching.pdf`)
  - Review Solutions
  - Video "Calculus Test - Curve Sketching & Optimization" 25:26 (the thumbnail says "Full Solutions!")
- **Other Unit Materials:** Lesson Package, Lesson Solutions, Workbook, Workbook Solutions. The review files are in Unit Review instead.
- **Short videos:**
  - First Derivative Test 25:21
  - Points of Inflection & the 2nd Derivative 17:05

### Unit 3: Derivatives of Trig & Exponential Functions (`/math12calc-unit-3`)
| # | Lesson | PDFs (note the file numbers) | Video |
|---|---|---|---|
| 1 | Derivatives of Trig Functions | `L1s/L1t/hw1s/hw1t-derivative-of-sine-and-cosine` | "Derivatives of SINE, COSINE, & TANGENT" 21:54 |
| 2 | Derivative Rules with Trig Functions | `L2…-more-derivatives-of-sine-functions` | "Derivative Rules with TRIG functions (full lesson)" 14:44 |
| 3 | Derivatives of Exponential Functions | **`L4…`**`-derivatives-of-exponential-functions` | "Derivatives of EXPONENTIAL functions (full lesson)" 22:02 |
| 4 | Derivative Rules with Exponential Functions | **`L5…`** | "Derivative Rules with EXPONENTIAL functions (full lesson)" 18:11 |
| 5 | Implicit Differentiation and Log | **`L6…`** | "Implicit Differentiation & Derivative of Log Functions (full lesson)" 19:33 |
| 6 | Applications of Trig and Exponential Derivatives | **`L8…`** / `hw8…-apps-of-expo-and-trig` | "Applications of Derivatives of Trig & Exponential Functions (full lesson)" 36:09 |

- **Other Unit Materials:**
  - Lesson Package and Solutions (`Calc-Unit-3-lessons-student-shorter.pdf`; L3 and L7 of the original package appear to have been dropped)
  - Review Questions (`Unit-3-Pretest-Derivatives-of-Trig-and-Exponential-spaces.pdf`)
  - Workbook and Solutions
  - Review Solutions
- **Short videos:**
  - Derivatives of Trig Functions 11:31
  - Derivatives of Exponential Functions 13:55
  - Implicit Differentiation 14:29

### Unit 4: Geometric Vectors (`/math12calc-unit-4`)
| # | Lesson | PDFs | Video |
|---|---|---|---|
| 1 | Intro to Vectors | L, LS, W, WS | "Introduction to Vectors (full lesson)" 18:29 |
| 2 | Vector Addition | L, LS, W, WS | "**6.2** Vector Addition & Subtraction (full lesson)" 39:07 |
| 3 | Scalar Multiplication of Vectors | L, LS, W, WS (`…-vector-multiplication`) | "Scalar Multiplication of Vectors (full lesson)" 24:37 |
| 4 | Force, Velocity, & Tension | L, LS, W, WS | "Applications of Vector Addition - Force, Velocity, & Tension" 43:59 |
| 5 | Resolution of Vector Components | L, LS, W, WS | "Gr. 12 Calculus&Vectors Lesson 5 - Rectangular Vector Components" 26:07 |

- **Unit Review:**
  - Review (`Pretest-Geometric-Vectors-27y5.pdf`) and Review Solutions
  - Practice Test (`Unit-4-Vectors-Test-Geometric-Vectors-V6-nov-23-jehn.pdf`)
  - Video "Geometric VECTORS Unit Test Solutions" 39:36
- **Other Unit Materials:** Lesson Package and Solutions (`Vectors-Unit-1-Student/Teacher.pdf`, named "Unit 1" because these come from a separate vectors course), Review Questions and Review Solutions (**duplicate copies** with different filenames from the ones in Unit Review), Workbook and Solutions.

### Unit 5: Algebraic Vectors (`/math12calc-unit-5`; page heading has a typo: "UNIT 5 - ALEBRAIC VECTORS")
| # | Lesson | PDFs | Video |
|---|---|---|---|
| 1 | Cartesian (Algebraic) Vectors | L, LS, W, WS | "Intro to Algebraic Vectors (full lesson)" 38:10 |
| 2 | Dot Product | L, LS, W, WS | "Dot Product (full lesson)" 23:36 |
| 3 | Applications of Dot Product | L, LS, W, WS | "Applications of Dot Product (full lesson)" 40:59 |
| 4 | Vectors in 3-Space | L, LS, W, WS | "Vectors in 3-Space (full lesson)" 40:53 |
| 5 | Cross Product | L, LS, W, WS (`L5t-cross-product.pdf` is 4 pp, typed red solutions; `hw5t` is 4 pp, Canon copier scan) | "Cross Product (full lesson)" 27:56 |
| 6 | Applications of Cross and Dot Product | L, LS, W, WS | "Applications of Dot & Cross Product (full lesson)" 37:59 |

- **Other Unit Materials:** Lesson Package and Solutions, Review Questions (`Unit-5-Pretest-Cartesian-Vectors.pdf`) and Solutions, Workbook and Solutions.
- No unit review videos and no short videos.

### Unit 6: Lines and Planes (`/math12calc-unit-6`)
| # | Lesson | PDFs | Video |
|---|---|---|---|
| 1 | Vector Equation of a Line in 2-Space | L, LS, W, WS | "Vector Equation of a Line in 2-space (full lesson)" 32:27 |
| 2 | Vector Equation of a Line in 3-Space | L, LS, W, WS | "Vector Equation of a Line in 3-Space" 22:47 |
| 3 | Vector Equation of a Plane | L, LS, W, WS | "Vector Equation of a PLANE (full lesson)" 32:05 |
| 4 | Scalar Equation of a Plane | L, LS, W, WS | "Scalar Equation of a PLANE (full lesson)" 27:40 |
| 5 | Intersections of Lines in 2 and 3 Space | L, LS, W, WS | "Intersections of Lines in 2&3-Space (full lesson)" 32:03 |
| 6 | Intersections of Lines and Planes | L, LS, W, WS (the video sits *above* the links here, unlike every other lesson) | "Intersection of a Line and a Plane (full lesson)" 25:47 |
| 7 | Intersections of Planes | L, LS, W, WS | "Intersection of 2 Planes (part 1 of lesson)" 17:55; "Intersection of 3 Planes (part 2 of lesson)" 27:37 |

- **Other Unit Materials:** Lesson Package and Solutions, Review Questions (`Unit-6-vectors-pretest-v2-wfx2.pdf`) and Solutions, Workbook and Solutions.

### MCV4U totals
- **36 lessons**: 6 + 6 + 6 + 5 + 6 + 7.
- **191 PDF links**:
  - 144 lesson-level (36 × 4)
  - 47 unit- and course-level
- **61 embedded videos, about 25.9 hours.** Main lesson videos run 14:44–45:33, with about 30 minutes of video per lesson on average. Proofs run 6–12 min, short recap videos 8–25 min, and test or exam solutions 25–53 min.
- Typical file sizes:
  - single lesson or worksheet PDF: 0.18–0.45 MB
  - unit lesson package or workbook: 2.2–2.4 MB
  - practice test: 0.95 MB
  - practice exam: 0.57 MB
- Files are served from `static1.squarespace.com` as `application/pdf` and open inline in the browser's PDF viewer, not as downloads.

### File naming convention (useful as a content model)
- `L#s` = lesson, **s**tudent (blank); `L#t` = lesson, **t**eacher (solved).
- `hw#s` / `hw#t` = worksheet, student / teacher.
- Unit-level: `…-STUDENT.pdf` / `…-TEACHER.pdf` (or `-SOLUTIONS`), `Unit-N-Pretest-….pdf`, `…-Test-…-V1d-mar-24.pdf`.
- Squarespace appends random suffixes on re-upload (`-zh8k`, `-dzkt`, `-wedb`…).

---

## 4. What the resources actually contain (opened and measured)

### Lesson note, blank (`L1s`, 4 pp). See `img/jensen-pdf-solved-lesson-notes.png` for the solved version.
- **Header:** a dashed-border box. Top left is the lesson title on a **yellow highlight** ("L1 – Derivative of a Polynomial Functions"). Top right says "Unit 1". Below the title: "MCV4U", then "*Jensen*".
- **Intro paragraph with fill-in blanks:** "…instantaneous rate of change is represented by the slope of the ________ at a point on the curve." The answer is "tangent", which the solved version fills in red.
- **Boxed formula callouts** on the right, e.g. "Newton's Quotient: f′(x) = lim h→0 [f(x+h) − f(x)]/h" and "Use Binomial Theorem: tᵣ₊₁ = (n r) aⁿ⁻ʳ bʳ".
- **Rules table** with columns **Rule | Derivative | Example**. Rows: Constant, Power, Constant Multiple, Sum, Difference. The *Example* column is left blank for students to fill in.
- "Proof of Power Rule:" followed by blank space.
- **Examples with big gaps:**
  - Example 1: 6 parts, a) 3x⁵ … f) −1/x⁵
  - Example 2: 4 parts, including (2x−3)(x+1) and (−8x⁶+8x²)/4x⁵
  - Example 3: tangent line, scaffolded with the labels "Point on the tangent line:", "Slope of tangent line:" and "Equation of tangent line:"
  - Example 4: points where the tangent slope is 24, with a **pre-drawn graph**
- Italic tip box: "**Remember:** The equation of the derivative tells you the slope of the tangent to the original function."

### Lesson Solutions (`L1t`, `L5t`)
- The same Word document with answers **typed in red** using the equation editor.
- Graphs are completed (e.g. the tangent line drawn in blue).
- Interpretations are written out in sentences: "This tells us that the instantaneous rate of change… when x = 5 is 32…".
- The vectors notes use the same layout, e.g. a grey box titled "Properties of Cross Product", then "Part 2: Cross Product of Geometric Vectors", then examples solved line by line in red, ending in words: "≅ 385.7 out of the page".

### Video ↔ note alignment (rule 3 evidence)
The YouTube description of "2.1 Derivatives of Polynomial Functions FULL LESSON" (28.5K views) reads:
- "Go to jensenmath.ca/12cv-l1-deriv-rules for the accompanying lesson and practice questions."
- Chapters: **1:03 Newton's Quotient Review · 11:44 Basic Derivative Rules · 18:48 example 1 · 23:51 example 2 · 28:57 example 3 · 34:50 example 4**

These chapters match the PDF section for section. **That old URL now returns 404**, so the video description has link rot. The final-exam video description lists a chapter for each question: "0:00 Question 1 Derivatives · 14:29 Question 2 Equation of tangent line · 19:00 Question 3 … 45:33 Curve Sketching".

### Worksheet (`hw1s`, 5 pp)
- **Header:** "W1 – Derivative of a Polynomial Functions" (same header box as the note).
- **10 numbered questions, about 30 sub-parts**, in a clear progression:
  1. Circle the functions with derivative zero (5 options)
  2. dy/dx ×6, including radicals and 1/x forms
  3. Tangent slope at a point ×3
  4. Differentiate ×5, mixed variables h(t), p(a), k(s)
  5. Point where the tangent slope is 0, then "use technology… what does the point correspond to?" (the vertex)
  6. Simplify then differentiate ×2
  7. Skydiver h(t) = 2500 − 4.9t², parts a–c
  8–9. Tangent line equations
  10. Flaming arrow h(t) = −4.9t² + 24.5t + 2, parts a–c
- **Answer box at the end:** a grey bordered box titled "Answers:" with **final answers only**, e.g. "7a) −49 m/s b) 17.5 seconds c) −171.5 m/s". See `img/jensen-pdf-worksheet-answer-box.png`.

### Worksheet Solutions (`hw1t`, 5 pp; `hw5t`, 4 pp)
- The blank worksheet printed, **solved by hand in pencil**, "SOLUTIONS" handwritten in the header, then **scanned on a Canon iR-ADV copier** (PDF Creator metadata). There's no text layer, so it isn't searchable or accessible. See `img/jensen-pdf-handwritten-worksheet-solutions.png`.
- Every step is shown. The method (e.g. rewriting radicals as exponents before differentiating) matches the video.

### Unit Lesson Package (`CALC-chapter-1-lessons-STUDENT`, 24 pp)
- Cover: "Name:" box, "UNIT 1- Derivative Rules / Lesson Package / MCV4U" and a math cartoon ("Hang up and derive!").
- **Unit 1 Outline page** (`img/jensen-pdf-unit-outline.png`):
  - Unit Goal paragraph.
  - Table with columns **Section | Subject | Learning Goals | Curriculum Expectations**. For example, L1 "Derivatives of Polynomial Functions" has goals "use Newton's Quotient… determine derivatives of polynomial functions" and expectations "A2.3, A3.1-3.4". L3 maps to B2.1 and L6 to B2.2-2.5.
  - **Assessments table** with columns Assessment | F/A/O | Ministry Code | P/O/C | KTAC:

    | Assessment | F/A/O | Ministry Code | KTAC |
    |---|---|---|---|
    | Note Completion | A | | |
    | Practice Worksheet Completion | F/A | | |
    | Quiz – Derivative Rules | F | | |
    | PreTest Review | F/A | | |
    | Test – Derivative Rules | O | A2.3, A3.1–A3.5, B2.1–B2.5 | K 21%, T 34%, A 10%, C 34% |

  - The quiz mentioned here is **not posted anywhere on the site**.
- After the outline, the 6 lesson notes are concatenated.

### Unit Workbook (28 pp)
All 6 worksheets for the unit in one file. Workbook Solutions are the handwritten scans combined.

### Unit Pre-Test Review (`Unit 1 Pre-Test Review – Derivative Rules`, 9 pp)
- **15 questions:** differentiate; product rule ×4; tangent equation; f″(−2); first and second derivatives; distance-time graph; toy missile; quotient rule; tangent slope; mixed differentiation; tangent at x = 1; "find all tangents with slope 3"; particle motion; fruit-bar price/revenue; mass of wire.
- Answers box on the last page.
- Review Solutions: 10 pp, handwritten scan (`img/jensen-pdf-pretest-handwritten-solutions.png`).

### Unit Practice Test (Unit 2, `img/jensen-pdf-unit2-test-ktac.png`, 5 pp)
- Header: a KTAC score grid "Knowledge /10 · Thinking /9 · Application /10 · Communication /10", then "**Total /39**", Name/Date, "MCV4U Test", "Unit 2 – Optimization".
- 11 questions, each with marks in brackets ([3], [4], [2], [3], [1], [4], [5], [3], [10], …).
- **Answer boxes are printed on the page**: "Decreasing: / Increasing:", "Point(s) of Inflection:", "Concave Up interval: / Concave Down interval:", "Absolute min: / Absolute max:".
- Q9 is the 10-mark curve-sketching algorithm.
- **Choice:** "Answer 10 or 11 not both" [4]. These are optimization word problems: a closed box with volume 10125 cm³, and two trains.
- Solutions exist **only as a video** (25:26).

### MCV4U Practice Final Exam (13 pp, `img/jensen-pdf-practice-exam-cover.png`)
- Cover:
  - "MCV4U Final Exam · Jensen · Name: · Practice Exam".
  - Instructions: "There is a **3 hour** maximum time limit… Calculators are permitted. Use **RADIAN** mode for the Calculus portion and **DEGREE** mode for the vectors portion… **box all final answers**… Use exact values wherever possible. Round to 3 decimal places… Please check over your solutions!"
  - KTAC weights: **K 30% · A 30% · T 20% · C 20%**.
  - Sections table:

    | Part | Points |
    |---|---|
    | Part 1: Derivatives and Applications | 25 |
    | Part 2: Curve Sketching and Optimization | 25 |
    | Part 3: Geometric and Algebraic Vectors | 30 |
    | Part 4: Lines and Planes | 20 |
    | **Total** | **/100** |
- **20 questions:**
  - Q1: differentiate a–h [16]
  - Q2: tangent [3]
  - Q3/Q4: sketch f′ from f, or f from f′ [1 each]
  - Q5: exponential diet model [4]
  - Q6: find b, c, then the 2nd derivative test [5]
  - Q7: 1st derivative test [4]
  - Q8: sketch from conditions [2]
  - Q9: golf-net optimization [4]
  - Q10: curve-sketching template [10]
  - Q11–16: vectors (sketch, hexagon, dot, cross, projection, parallelogram area, pilot and wind, unit vector)
  - Q17–20: lines and planes (vector and scalar equations, systems of 2 lines and 3 planes, point-plane distance)
- **Q10 template** (`img/jensen-pdf-exam-curve-sketch-template.png`) is a boxed 8-step algorithm:
  1. State any asymptotes or holes
  2. x and y intercepts
  3. Critical points
  4. Possible points of inflection
  - 5/6/7. Sign chart using critical numbers, POIs and VAs for increase/decrease and concavity
  8. Graph (on a grid)
- **Inconsistencies:** the cover says "Number of Pages: 7" but the PDF has 13. Part 3 is labelled "Vectors [30]", and Lines and Planes appears as both "Part 3 … [18]" and "Part 4 … 20". There's no answer key; the solutions are only in the 52:36 + 39:48 videos.

### Other courses (pattern check)
- **MHF4U Unit 1** (`/math12af-unit-1`): the same 4-link lesson blocks (5 lessons: Power Functions, Polynomial Functions, Factored Form, Transformations, Symmetry), 1 video each, and the same 6-item Other Unit Materials (`Chapter-1-unit-package-STUDENT/TEACHER`, `Unit-1-REVIEW-polynomial-functions(-SOLUTIONS)`, `Chapter-1-workbook-STUDENT/TEACHER`).
- **MHF4U review** (`/math12af-review`): "ADVANCED FUNCTIONS PRACTICE EXAM: Practice Exam" and "ADVANCED FUNCTIONS REVIEW: Course review problem set / Solutions".
- **MTH1W Unit 1:** the same 4-link pattern.

So the pattern is site-wide and stable.

---

## 5. Why it's "straight to the point"

1. **Zero friction:** no account, no email, no sign-up nudge, no cookie banner, no ads, no pop-ups. PDFs open inline. Videos play inline.
2. **Shallow hierarchy:** Home, then Course (6–9 units), then Unit (5–7 lessons), then a file. A PDF is 3 clicks from the homepage and 1 click from the unit page.
3. **The same 4 links in the same order with the same labels, every lesson, every course.** Students learn it once. The labels are plain verbs/nouns ("Lesson", "Worksheet of Practice Problems"), with no jargon or branding.
4. **One person, one method:** the note, the solved note, the video and the worksheet solutions all come from the same teacher, so the method never conflicts between resources. The video is a walk-through of the blank note.
5. **Classroom-ready packaging:** per-lesson files for nightly homework, plus per-unit bundles (lesson package, workbook) for printing a whole unit, plus review/pre-test, practice test and final exam for assessment season. Teachers use it directly because it mirrors how an Ontario course runs (outline, KTAC, curriculum codes).
6. **Honest scope:** it's a resource dump, not an app, and the site doesn't pretend otherwise.

## 6. What's bad or annoying (things Tangent should avoid)

**Findability and navigation**
- No site search. No lesson index across units. You can't type "chain rule" anywhere to find it.
- No breadcrumbs, no "back to MCV4U", no next/previous lesson or unit links, no footer. Every move goes through the header "All courses" link and two scrolling pages.
- URL slugs are meaningless (`/new-home-page-1-1-2-1-1`, `/math9-unit-1-2-1-1-1-1-1-1`). Page titles can be stale: "Grade 12 Calc Home", and the Grade 9 Unit 1 title says "Polynomial Expressions" while the page is Number Sense.
- **Three numbering systems** for the same thing:
  - site "Lesson 4 Quotient Rule"
  - video "**2.5** Quotient Rule"
  - Unit 3 files numbered L1, L2, **L4, L5, L6, L8**
  Unit 4's unit package is named "Vectors-Unit-**1**".
- Link rot: video descriptions point to old URLs that now 404 (e.g. `/12cv-l1-deriv-rules`).
- The unit structure is inconsistent. Only Units 2 and 4 have a "Unit Review" section with a Practice Test. Unit 4's review files are duplicated under two names. The video sits above the links in U6 L6. The U5 heading has a typo ("ALEBRAIC").
- The practice exam and practice tests have no written answer key, only long videos.

**Format**
- Everything is a PDF built in Word. You can't search across files, reflow text, zoom properly on a phone, or read it with a screen reader.
- Handwritten solutions are copier scans with no text layer.
- The blank notes assume you'll print them; on a phone, the big writing gaps just mean scrolling.
- There's no indication of length before opening: no page counts, no video lengths, no time estimates.

**Design and performance**
- Decorative bands, chalkboard photos and big "Click Here" buttons take a lot of vertical space. "Click Here" is non-descriptive link text.
- Unit pages embed **13–14 YouTube iframes** at load (Embedly, none lazy). The topic-video page embeds **46**. Pages are about 7,800px tall on desktop and longer on mobile.
- On mobile:
  - Hero bands leave about 600 device px of empty grey above Lesson 1.
  - The 4 links are small underlined serif text (tight tap targets).
  - Each lesson's videos stack full-width, so reaching a late lesson takes a lot of scrolling.

**Learning features: none**
- No progress tracking, no "done" checkmarks, no instant feedback, no online practice, no quizzes (the outline lists a "Quiz – Derivative Rules" that doesn't exist online), no mastery, no hints.
- The answer box gives final answers only. The worked steps are in a separate PDF, with no per-question links between them.
- Contact requires first name, last name and email.

---

## 7. Copy / adapt / skip for Tangent

Copy the **structure and behaviours**, never the content. The materials are Jensen's. Tangent's notes, videos and solutions must be our teacher's own.

### COPY (as is)
| Feature | Spec for Tangent |
|---|---|
| No account, no gate | Every lesson, video, note and practice item opens without sign-in. Progress lives in localStorage. The optional account (username + password) only syncs it. |
| Fixed per-lesson resource slots, always in the same order with the same labels | Per lesson: **Video**, **Notes (blank)**, **Notes (solved)**, **Practice**, **Practice solutions**. Never rename them per lesson. |
| Blank guided note + solved twin | Keep the "fill-in" note style: fill-in blanks, a rules table with an empty *Example* column, scaffold labels like "Point on the tangent line: / Slope of tangent line: / Equation of tangent line:", and a "Remember:" tip box. Offer both versions as printable PDFs. |
| Video chapters = note examples | Every lesson video gets chapters named exactly like the note's sections ("Newton's Quotient Review", "Example 1"…). This is the backbone of rule (3). |
| Worksheet progression | About 10 questions and 25–30 parts per lesson: recognise, then compute, then evaluate at a point, then simplify-first, then 2–3 word problems, then a tangent/application question. |
| Final-answer box + full worked solutions | Final answers for quick self-checking, plus full step-by-step solutions in the teacher's method. |
| Unit-level bundles | "Unit package" (all notes) and "Unit workbook" (all practice) as printable downloads per unit, for teachers and printing. |
| Unit outline with learning goals + Ontario expectation codes | Store per lesson: learning goals and curriculum codes (A2.3, A3.1–3.5, B2.1–2.5…). Show them in a collapsible "What you'll learn / Curriculum" on the unit page. |
| Pre-test review per unit | About 15 mixed questions with an answer key. In Tangent this becomes the **unit review set**. |
| Practice test with marks and KTAC | Each question tagged K/T/A/C with marks in brackets, totalled like "/39 (K 10, T 9, A 10, C 10)". Include an "answer one of these two" choice. |
| Practice final exam blueprint | 3 hours, calculator allowed, radian mode for calculus and degree mode for vectors, "box final answers", exact values or 3 decimal places, **Part 1 Derivatives & Applications 25 / Part 2 Curve Sketching & Optimization 25 / Part 3 Geometric & Algebraic Vectors 30 / Part 4 Lines & Planes 20 = 100**, KTAC 30/30/20/20. 20 questions. |
| Curve-sketching algorithm template | The 8-step boxed template (asymptotes/holes, intercepts, critical points, possible POIs, sign chart, graph). In Tangent this becomes a **structured multi-step answer** where each box is graded separately. |
| MCV4U unit/lesson breakdown | 6 units / 36 lessons as in §3. It's a proven Ontario sequence (Derivative Rules, Curve Sketching, Trig & Exponential Derivatives, Geometric Vectors, Algebraic Vectors, Lines & Planes) and a sensible default if our teacher's order differs only slightly. |

### ADAPT (keep the idea, fix the execution)
| Jensen does | Tangent should |
|---|---|
| PDFs for everything | Native HTML lessons (KaTeX), reflowing on a phone, searchable, accessible. Keep a "Print notes (PDF)" button per lesson and per unit. |
| Handwritten scanned solutions | Typed step-by-step solutions in the **same steps as the video**, each step revealable. Each solution links "Watch this in the video ▶ 18:48" to the matching chapter. Optional: a photo of the teacher's handwritten page as an extra. |
| Answer box with final answers only | **Instant per-question checking** (Khan-style), and "Why?" feedback that names the specific mistake (e.g. "You differentiated before rewriting √x as x^½. See Example 1c"). |
| Test and exam solutions only as 25–53 min videos | Written solutions per question, each linked to its timestamp (Jensen's descriptions already show the idea: "14:29 Question 2 Equation of tangent line"). |
| One 20–45 min video per lesson, plus proofs and recaps scattered across the page | One main video per lesson with a chapter list under it (tap to seek), a visible duration ("32 min · 6 chapters") and "Proof" or "Quick recap (10 min)" as secondary chips. |
| 13–46 eager iframes per page | Thumbnail facade (`lite-youtube`-style). Load the player only on tap. |
| Unit page as a giant stacked column | Compact unit page: one row per lesson ("1.4 Quotient Rule · 27 min video · 10 practice Qs · ✓ progress"). Tapping a row opens the lesson page. Breadcrumbs, prev/next lesson, a sticky "Next lesson →" on mobile. |
| 3 numbering schemes | One ID everywhere: **Unit.Lesson** (e.g. 1.4) in URLs, titles, files, video titles and practice IDs. |
| Junk slugs | `/mcv4u/1-derivative-rules/1-4-quotient-rule` |
| No search | Global search across lessons, examples and practice questions ("chain rule", "cross product"). |
| No length info | Show page counts, video minutes and question counts up front. |
| Practice exam as a printable only | Printable PDF **and** an optional timed mode (3:00:00 countdown, parts with point totals, results by part and by KTAC category). This becomes our "timed quiz" building block. |
| Practice test for 2 of 6 units | A practice test for **every** unit (10–12 questions, about 40 marks, KTAC-tagged). |
| Quiz listed in the outline but missing | A short per-lesson quiz (e.g. 5 questions, instant feedback), feeding mastery. |
| Video descriptions linking to the site | Keep linking YouTube to Tangent, but use permanent URLs that redirect when we restructure, so links don't rot. |

### SKIP
- Squarespace marketing layout: decorative hero bands, chalkboard-photo cards as the only description, "Click Here" / "Open" buttons, wavy dividers, an announcement bar for new YouTube videos.
- The "Fun videos" page with 46 embeds. If we have extras, show a lazy grid with a filter.
- A contact form that requires first name, last name and email. If we want feedback, use an optional anonymous "Report a problem with this question" box with no email field (fits rule 2).
- Legacy duplicate courses (Grade 9 old vs new). Hide or archive old versions.
- Duplicate files under two names, and random filename suffixes.
- A donations page as a primary nav item. Not a priority for a free school-aligned site; if ever needed, put it in a footer link.

---

## 8. Quick reference: exact labels/copy seen

- Lesson links: "Lesson" · "Lesson Solutions" · "Worksheet of Practice Problems" · "Worksheet Solutions"
- Unit sections: "UNIT REVIEW" (Practice Test · Review · Review Solutions) · "OTHER UNIT MATERIALS" (Lesson Package · Lesson Solutions · Workbook · Workbook Solutions · Review Questions · Review Solutions, each with an [Open] button)
- Short videos: "Short video for chain rule of derivatives." · "Review of all derivative rules"
- Course page: "WELCOME TO GRADE 12 CALCULUS & VECTORS. CHOOSE YOUR UNIT BELOW."
- Home: "WELCOME TO JENSENMATH.CA" / "SCROLL DOWN TO FIND FREE MATERIAL FOR ALL HIGH SCHOOL MATH COURSES." / "MATH VIDEOS BASED ON TOPIC"
- Review page: "PRACTICE EXAM" · "COURSE REVIEW" · "Unit 1, 2, & 3 Review Questions" · "Solutions to units 1,2, & 3"
- PDF headers: "L1 – Derivative of a Polynomial Functions | Unit 1 | MCV4U | Jensen"; "W1 – …"; "Unit 1 Pre-Test Review – Derivative Rules"; "MCV4U Test · Unit 2 – Optimization · Total /39"
- Exam instructions: "box all final answers" · "Use exact values wherever possible. Round to 3 decimals places if you give an approximate answer." · "Please check over your solutions!"

## 9. Screenshots (in `docs/research/img/`)

| File | Shows |
|---|---|
| `jensen-home-desktop.png` / `jensen-home-mobile.png` | Homepage hero and course rows |
| `jensen-mobile-menu.png` | Full-screen mobile nav overlay (4 links + YouTube icon) |
| `jensen-mcv4u-course-page.png` | MCV4U unit chooser bands with "Click Here" |
| `jensen-unit1-desktop.png` / `jensen-unit1-mobile.png` / `jensen-mobile-mcv4u-unit1.png` | Unit page lesson blocks (4 links + embeds); mobile stacking and empty hero |
| `jensen-unit1-other-materials.png` | "Other Unit Materials" [Open] grid + "Short video for…" rows |
| `jensen-course-review-page.png` | MCV4U review page (practice exam, review sets, exam videos) |
| `jensen-topic-videos.png` | Topic-videos page |
| `jensen-pdf-solved-lesson-notes.png` | L1t solved note (red typed answers, header box, formula callout) |
| `jensen-pdf-handwritten-worksheet-solutions.png` | hw1t scanned handwritten solutions |
| `jensen-pdf-unit-outline.png` | Unit outline: learning goals, curriculum codes, assessments, KTAC |
| `jensen-pdf-unit-practice-test.png` | Unit practice test page |
| `jensen-pdf-practice-exam-cover.png` | Final exam cover (3 h, KTAC, parts/points) |
| **new:** `jensen-pdf-worksheet-answer-box.png` | Worksheet last page with the grey "Answers:" final-answer box |
| **new:** `jensen-pdf-unit2-test-ktac.png` | Unit 2 test page 1: KTAC grid, /39, printed answer boxes |
| **new:** `jensen-pdf-exam-curve-sketch-template.png` | Exam Q10: 8-step curve-sketching template |
| **new:** `jensen-pdf-pretest-handwritten-solutions.png` | Pre-test review solutions (handwritten scan) |

## 10. Method notes and limits
- Read-only throughout. I didn't submit the contact form, press Donate or interact with YouTube; I only read pages and metadata.
- The PDF viewer page can't be scripted or screenshotted through the extension. I fetched PDFs with WebFetch (which caches the bytes in a local tool-results folder) and rendered pages locally with Poppler. Page counts, question counts and quotes come from those files.
- Video lengths come from YouTube watch-page metadata, and titles from oEmbed. The channel stats are as of 2026-11-04.
- I didn't change the window size, because the Chrome window is shared with other explorers. The mobile observations come from the mobile screenshots already in `img/` and the DOM (the hamburger exists, there's no search or footer).
