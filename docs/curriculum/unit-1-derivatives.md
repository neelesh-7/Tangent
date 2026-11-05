# Unit 1: Derivatives (Drive folder "1. Derivatives")

Source folder: `1IgbpiLuV5obPFJNokOj0F8TV2PwuRWU8`. Listing it shows exactly 3 files and no subfolders, the same 3 named in the assignment.
These materials were shared with the owner (an "MCV 4UI" class). Everything below is paraphrased. The worked examples from the notes are restated so their solution steps can be checked. **The site must not reuse these exact functions or the test's exact questions.** Generate parallel ones (section 5).

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Derivatives_Notes_1.pdf | 1W88spJvkyjzk15mdFo6rA13DRguXflK0 | 24 | Drive text extraction (badly garbled, because the work is pencil handwriting) **plus every page rendered at 2x to PNG and viewed**. Faint or ambiguous lines were re-cropped at 4x with contrast enhancement. |
| Derivatives_Notes_2.pdf | 1TfawUZN9MJhe9jEVw-1VD5TwdsE8CRuD | 8 | Text extraction plus all 8 pages viewed as images. Pages 5, 6 and 7 are three scans of the **same** page (Day 9 "iii/iv alternatively"). |
| Derivatives_Test.pdf | 1CUU7lW2txeIDbG0ctRYePnT7AlA8Va2e | 5 | Text extraction plus all 5 pages viewed as images, with every question re-cropped at 4x. It is a graded student copy scored **50/50 ("Perfect!")**. |

**All 37 of 37 pages were viewed as images.** The math below comes from the images, not the text extraction.
Notes 1 p6 and p7 are two photos of the same Day 3 handout page. In the p6 photo, a corner of the Unit 1 test is visible underneath.
Local copies: `docs/curriculum/raw/unit-1/*.pdf`, page renders in `raw/unit-1/img/`, zoomed crops in `raw/unit-1/zoom/`.

**Format.** The notes are typed handouts (Comic Sans style, header "MCV 4UI", "Unit 1 Day N") with handwritten pencil fill-ins. The handwriting matches the student's answers on the test, so these are **a student's filled-in notes, not a teacher key**. Section 2.10 lists the few slips I found.

**Missing material (important):** the notes begin at **Day 2, question 2**. All of **Day 1** (presumably the slope of the tangent, the instantaneous rate of change and the *first-principles definition*) and **Day 2 Q1** are not in the Drive. The notes refer back to "homework from Day 1" (#1 a–d, #2, #3), and the test assesses first principles (Q4) and domain (Q3), so those lessons happened but were not scanned.

---

## 2. Lesson sequence (as the notes present it)

| Day | Heading(s) in notes | Pages |
|---|---|---|
| 1 | *(not in Drive; inferred: first principles / derivative definition)* | none |
| 2 | (untitled differentiability page, starts at Q2) · **Limit Laws** · "The Limit Laws" (clean reference sheet) | N1 p1–5 |
| 3 | **Basic Differentiation Rules** | N1 p6–10 |
| 4 | **Equations of Tangents** | N1 p11–12 |
| 5 | **The Product Rule** (+ Proof, Extended Product Rule) | N1 p13–15 |
| 6 | **The Quotient Rule** (+ Proof) | N1 p16–19 |
| 7 | **Composite Functions** · **The Chain Rule** | N1 p20–22 |
| 8 | **The Chain Rule Part II** (Leibniz) · **Chain Rule With Power Rule** | N1 p23–24, N2 p1–2 |
| 9 | **The Chain Rule Part III** | N2 p3–8 |

There is no second-derivative, velocity, implicit, trig or exponential content in this unit. A faint *bleed-through* from an adjacent unscanned page on N2 p5–p8 shows "second derivative" notation and meanings (derivative of a derivative, rate of change of a rate of change, acceleration from a position function s(t)). That material belongs to the next unit (Unit 2 Day 1).

**Notation used across the unit:** `f'(x)`, `y'`, `g'(x)`, `h'(t)`, and later `dy/dx` and `d[f(x)]/dx`. The first-principles definition is always written in the **h-form**, `f'(x) = lim_{h→0} [f(x+h) − f(x)] / h`. There is no Δx form and no `x→a` form anywhere.

---

### Day 2a: Differentiability (cusps and discontinuities)

**Goal:** recognise from a graph where a function is not differentiable, and explain why with correct terminology.

**Language used:** "rate of change", "cusp", "a **unique tangent does not exist**" / "no single tangent exists at (0, f(0))", "∴ f(x) is not differentiable at x = …".

**Worked examples**
1. *Show that |x| is not differentiable at 0.* The notes argue as follows:
   - For x < 0 the rate of change is −1, and for x > 0 it is +1.
   - At x = 0 there is a **cusp**, so a unique tangent does not exist.
   - ∴ |x| is not differentiable at x = 0.

   The graph is a V with its vertex at the origin.
2. *Another cusp graph* (illustration only). A smooth curve dips to a sharp point on the x-axis, labelled "cusp".
3. *Discontinuity.* A piecewise function: y = x − 2 for x < 0 and y = x + 3 for x ≥ 0. The graph has a jump at 0 (open circle on the lower piece, closed circle on the upper piece).
   - Statement: "There is a discontinuity at x = 0".
   - Conclusion: ∴ not differentiable at x = 0.

**Note.** The class calls the vertex of an absolute-value "V" a **cusp**. Most textbooks call it a *corner*. Mirror the class word ("cusp") but accept both. Vertical tangents are not mentioned.

---

### Day 2b: Limit Laws

**Goal:** evaluate limits by applying named laws one step at a time.

**The 8 laws, numbered as in the notes.** All assume lim f and lim g exist and c is a constant.
1. lim_{x→a} c = c (graph: a horizontal line; worked: lim_{x→1} 3 = 3)
2. lim_{x→a} x = a (graph: y = x; worked: lim_{x→2} x = 2)
3. lim c·f(x) = c·lim f(x) (graph: y = 3x vs y = x; worked: lim_{x→1} 3x = 3·lim x = 3)
4. lim [f(x) ± g(x)] = lim f(x) ± lim g(x)
5. lim [f(x)·g(x)] = [lim f(x)]·[lim g(x)]
6. lim f(x)/g(x) = lim f(x) / lim g(x), **provided lim g(x) ≠ 0**
7. lim [f(x)]ⁿ = [lim f(x)]ⁿ
8. lim ⁿ√f(x) = ⁿ√(lim f(x)), n ∈ R, "if the root on the right side exists"

These laws are cited **by number** later ("Law 3", "Law 4", "Law 5") in the derivative-rule proofs.

**Method and layout.** Write one law application per line. To the right of each line, put a curly brace `}` followed by the law written out symbolically. When only Laws 1 and 2 remain, substitute and evaluate.

**Worked examples** (the instruction is to evaluate and state the law used at each step)
- **a) lim_{x→2} (3x² + 4x − 1).**
  1. Sum/difference law: lim 3x² + lim 4x − lim 1.
  2. Constant-multiple law: 3·lim x² + 4·lim x − lim 1.
  3. Power law: 3(lim x)² + 4·lim x − lim 1.
  4. Substitute: 3(2)² + 4(2) − 1 = 12 + 8 − 1 = **19**.
- **b) lim_{x→3} [(x + 5)(x² − 6)].**
  1. Product law: [lim(x + 5)]·[lim(x² − 6)].
  2. Sum/difference law: [lim x + lim 5]·[lim x² − lim 6].
  3. Power law: [lim x + lim 5]·[(lim x)² − lim 6].
  4. Substitute: (3 + 5)(9 − 6) = (8)(3) = **24**.
- **c) lim_{x→7} (3x + 8)/(x − 7).**
  1. Quotient law: lim(3x + 8) / lim(x − 7).
  2. Sum law, then constant-multiple law and Law 1.
  3. Substitute: (3·7 + 8)/(7 − 7) = 29/0, "undefined".
  4. **∴ The limit does not exist.**

  ⚠ Strictly, Law 6 cannot be applied here, because its condition lim g ≠ 0 fails. The correct justification: the numerator → 29 and the denominator → 0, so the quotient grows without bound (→ +∞ from the right, −∞ from the left), and the limit DNE. The site should teach it the correct way. The conclusion "DNE" is right.

---

### Day 3: Basic Differentiation Rules

**Goal:** use "short cuts" in place of first principles.

**Rules (as boxed in the notes)**
- **Constant Function Rule:** if f(x) = k, then f'(x) = 0. This is found "by considering the shape of the graph": a horizontal line has slope 0. Examples: f(x) = 3, y = −1 and g(x) = 2/3 all have derivative 0.
- **Power Rule:** if f(x) = xⁿ with n ∈ R, then f'(x) = n·xⁿ⁻¹.
  - It is found from the pattern x² → 2x, x³ → 3x², x⁴ → 4x³ (results from Day 1's first-principles work).
  - **No proof is given.** Next to it is a small Pascal's-triangle sketch (1 / 1 2 1 / 1 3 3 1 / 1 4 6 4 1), which hints that the teacher mentioned the binomial expansion of (x + h)ⁿ as the reason.
- **Constant Multiple Rule:** if f(x) = k·g(x), then f'(x) = k·g'(x).
  - **Proved from first principles:** lim_{h→0} [k·g(x+h) − k·g(x)]/h = lim k[g(x+h) − g(x)]/h = k·lim [g(x+h) − g(x)]/h (annotated "} Law 3") = k·g'(x).
- **Sum/Difference Rule:** if f(x) = p(x) ± q(x), then f'(x) = p'(x) ± q'(x).
  - **Proved from first principles:**
    1. Expand f(x+h) − f(x).
    2. Regroup as [p(x+h) − p(x)]/h + [q(x+h) − q(x)]/h.
    3. Split into two limits ("} Law 4").
    4. Result: p'(x) + q'(x).

**Worked examples**
- **#5 (rules only):**
  - 11 → 0
  - x²⁴ → 24x²³
  - 5x² → 5(2x) = 10x (written with the intermediate "5(2x)" step)
  - 4x³ − x + 9 → 12x² − 1
  - 5x³ − 3x² + 7x + 8 → 15x² − 6x + 7
- **Day 1 homework redone with short cuts:**
  - x² − 4 → 2x
  - h(t) = t² + 3t − 1 → h'(t) = 2t + 3 (a variable other than x is used)
  - 3x² − 2x + 1 → 6x − 2
  - y = 2x − x² → 2 − 2x

  A printed note says Day 1 #2 and #3 still need rules "stay tuned". This implies those homework questions were rational and/or radical functions, done by first principles on Day 1.
- **#6 (instruction: "Write final answers with positive exponents"):**

  **Method:** ① rewrite every radical or reciprocal as a power, ② apply the power rule, ③ rewrite with positive exponents, often back in radical form.
  - a) 2x⁻³ + 8x − 7 → −6x⁻⁴ + 8 = −6/x⁴ + 8
  - b) 8∜x = 8x^(1/4) → 8(¼x^(−3/4)) = 2x^(−3/4) = 2/x^(3/4) = **2/∜(x³)**
  - c) √(x³) = x^(3/2) → (3/2)x^(1/2) = **(3/2)√x**
  - d) 1/x = x⁻¹ → −1x⁻² = **−1/x²**
  - e) 7x² − 4√x = 7x² − 4x^(1/2) → 14x − 2x^(−1/2) = **14x − 2/√x**
  - f) 4/x³ = 4x⁻³ → −12x⁻⁴ = **−12/x⁴**
  - g) (3x⁵)⁴: **simplify first** with exponent laws, giving 81x²⁰ → **1620x¹⁹**
  - h) −4/√x = −4x^(−1/2) → *the notes' answer is wrong; see 2.10.* Correct: (−4)(−½)x^(−3/2) = 2x^(−3/2) = **2/√(x³)** (= 2/(x√x)).
  - i) (3x + 2)²: **expand first** (the chain rule has not been taught yet), giving 9x² + 12x + 4 → **18x + 12**

---

### Day 4: Equations of Tangents

**Goal:** find the tangent line in **standard form Ax + By + C = 0**.

**Method (the numbered steps written in the notes):**
1. Determine m = f'(x).
2. Take f'(a) at the given x.
3. Determine the y-value f(a).
4. Determine the line equation using the **slope formula** m = (y − y₁)/(x − x₁). Cross-multiply, clear fractions and move everything to one side.
5. End with a sentence: "∴ The equation of the tangent at x = … is …".

**This differs from the common alternative.** The notes never use y = mx + b or y − y₁ = m(x − x₁) written that way. They always start from the slope formula as a fraction and cross-multiply. The tangent is always given in standard form with integer coefficients.

**Worked examples**
1. **y = 1/√x at x = 1.**
   - Rewrite as f(x) = x^(−1/2), so f'(x) = −½x^(−3/2) = −1/(2x^(3/2)).
   - f'(1) = −½ and f(1) = 1.
   - −½ = (y − 1)/(x − 1), so −½x + ½ = y − 1, so −x + 1 = 2y − 2.
   - **x + 2y − 3 = 0**
2. **y = x² + 6x + 9, tangent with slope 4.**
   - f'(x) = 2x + 6 = 4 gives x = −1 (labelled "x-coordinate").
   - f(−1) = 4.
   - 4 = (y − 4)/(x + 1), so 4x + 4 = y − 4.
   - **4x − y + 8 = 0**
3. **Points where y = x³ + 2x² − x + 5 has slope −2.**
   - f'(x) = 3x² + 4x − 1 = −2, so 3x² + 4x + 1 = 0, so (x + 1)(3x + 1) = 0, giving x = −1 or x = −1/3.
   - f(−1) = 7.
   - f(−1/3) = −1/27 + 2/9 + 1/3 + 5 = (−1 + 6 + 9 + 135)/27 = 149/27 (common denominator shown).
   - **Points (−1, 7) and (−1/3, 149/27)**. A cubic is sketched faintly behind.

---

### Day 5: The Product Rule

**Motivation.**
- p(x) = (x² + 2)(x + 5) is first expanded to x³ + 5x² + 2x + 10, giving p'(x) = 3x² + 10x + 2.
- Then the notes "consider p(x) as two separate functions": f = x² + 2 and g = x + 5, with f' = 2x and g' = 1.

**Rule (boxed):** if p(x) = f(x)·g(x), then **p'(x) = f'(x)·g(x) + f(x)·g'(x)**.
- Mnemonic: (fg)' = f'g + fg'. The notes add **"informal, don't write on test"**.
- Verification: 2x(x + 5) + (x² + 2)(1) = 2x² + 10x + x² + 2 = 3x² + 10x + 2 ✓.

**Proof of the Product Rule (from first principles)**
1. p'(x) = lim [f(x+h)g(x+h) − f(x)g(x)]/h.
2. **"Adding zero"**: subtract and add f(x)·g(x+h) in the numerator.
3. Split into two fractions and factor each: g(x+h)·[f(x+h) − f(x)]/h + f(x)·[g(x+h) − g(x)]/h.
4. Apply **Law 4** (split the sum) and **Law 5** (split each product into a product of limits).
5. Result: f'(x)·g(x) + f(x)·g'(x).

The proof uses lim g(x+h) = g(x) without comment, so continuity is assumed implicitly. **This proof is tested (it is the model for the Q13-style proof).**

**Worked examples**
- **#1a (x² − 3x)(x⁵ + 3)**
  - (2x − 3)(x⁵ + 3) + (x² − 3x)(5x⁴).
  - Expand and collect. Correct result: **7x⁶ − 18x⁵ + 6x − 9**. The notes have a slip; see 2.10.
- **#1b (√x + 1)(3x² − 5x)**
  - (1/(2x^(1/2)))(3x² − 5x) + (x^(1/2) + 1)(6x − 5)
  - = (3/2)x^(3/2) − (5/2)x^(1/2) + 6x^(3/2) − 5x^(1/2) + 6x − 5
  - = **(15/2)x^(3/2) + 6x − (15/2)√x − 5**
- **#2 Tangent to (x³ − 5x + 2)(3x² − 2x) at (1, −2).**
  - The product rule gives (3x² − 5)(3x² − 2x) + (x³ − 5x + 2)(6x − 2).
  - A margin note says "can find slope here", i.e. you could substitute x = 1 straight away.
  - The notes expand anyway: 15x⁴ − 8x³ − 45x² + 32x − 4, so h'(1) = −10.
  - −10 = (y + 2)/(x − 1), giving **10x + y − 8 = 0**.
- **Extended Product Rule (boxed, derived):**
  - (fgh)' = f'(gh) + f(gh)' = f'(gh) + f(g'h + gh') = **f'gh + fg'h + fgh'**.
- **#3 x(4x − 1)(6x + 3)**
  - (1)(4x − 1)(6x + 3) + x(4)(6x + 3) + x(4x − 1)(6) = (24x² + 6x − 3) + (24x² + 12x) + (24x² − 6x)
  - = **72x² + 12x − 3**
- **#4 abstract**
  - a) x⁴·g(x) → **4x³g(x) + x⁴g'(x)**
  - b) (2x + 1)·h(x) → 2h(x) + (2x + 1)h'(x) = **2h(x) + 2x·h'(x) + h'(x)**

---

### Day 6: The Quotient Rule

**Rule (boxed):** if h(x) = f(x)/g(x), then **h'(x) = [f'(x)g(x) − f(x)g'(x)] / [g(x)]²**. Mnemonic: (f/g)' = (f'g − fg')/g².

**Proof (via the product rule, NOT first principles):**
1. h = f/g, so h(x)·g(x) = f(x).
2. Product rule: h'g + hg' = f' (annotated "} Product Rule").
3. h'g = f' − hg', so h' = (f' − hg')/g.
4. Substitute h = f/g: [f' − (f/g)·g']·(1/g).
5. Common denominator: [(f'g − fg')/g]·(1/g) = (f'g − fg')/g².

**This differs from the common alternatives** (first-principles proof, or writing f·g⁻¹ and using product + chain). It is exactly the proof examined in test Q13, rewritten with the letters a, b, c.

**Worked examples**
1. **(3x − 4)/(x² + 5)**
   - [3(x² + 5) − (3x − 4)(2x)]/(x² + 5)² = (3x² + 15 − 6x² + 8x)/(x² + 5)²
   - = **(−3x² + 8x + 15)/(x² + 5)²**
   - Tip in the margin: **"leave factored"** (do not expand the denominator).
2. **(x² + 2x − 3)/(x³ + 1)**
   - [(2x + 2)(x³ + 1) − (x² + 2x − 3)(3x²)]/(x³ + 1)²
   - = **(−x⁴ − 4x³ + 9x² + 2x + 2)/(x³ + 1)²**
3. **x⁴/g(x)** (abstract) → **[4x³g(x) − x⁴g'(x)]/[g(x)]²**
4. **Tangent to (x² + 2)/(3 − 2x) at x = 1.**
   - f(1) = 3.
   - f'(x) = [2x(3 − 2x) − (x² + 2)(−2)]/(3 − 2x)² = (−2x² + 6x + 4)/(3 − 2x)².
   - f'(1) = 8.
   - 8 = (y − 3)/(x − 1), giving **8x − y − 5 = 0**.
5. **Horizontal tangents of (x² + 4x + 3)/(x² + 4x + 5).**
   - Quotient rule, then set the derivative equal to 0 and **expand the whole numerator**: 0 = (… 10 terms …)/(x² + 4x + 5)².
   - "0 = 4x + 8", i.e. only the numerator is set to 0. So x = −2.
   - f(−2) = (4 − 8 + 3)/(4 − 8 + 5) = −1.
   - Correct point: **(−2, −1)**. The notes write (−2, 1); see 2.10.
   - *A faster route* (not in the notes): factor out (2x + 4), and the numerator is 2(2x + 4).

---

### Day 7a: Composite Functions

- **Definition:** a function made up (composed) of other functions. (f∘g)(x) = f(g(x)), read "f of g at x".
- **Task type:** given y, choose f and g so that y = f(g(x)), then verify by substituting.
- **Tip (printed):** "Choose f and g so that you can easily take the derivative!"

**Worked examples**
- a) √(3x³ − 7): f(x) = √x, g(x) = 3x³ − 7
- b) 3/(2x² + 1): f(x) = 3/x, g(x) = 2x² + 1
- c) (2x³ + 5x² + 7)⁵: f(x) = x⁵, g(x) = 2x³ + 5x² + 7
- d) ∛(x + 5): f(x) = ∛x, g(x) = x + 5

Each is checked by writing, for example, f(3x³ − 7) = √(3x³ − 7).

### Day 7b: The Chain Rule ("composite functions" layout)

**Rule (boxed):** if f and g are differentiable and h(x) = f(g(x)), then **h'(x) = f'(g(x))·g'(x)**.

**Layout used every time.** This is the layout the test means by "using composite functions … as demonstrated in class".
1. "let f(x) = (outer), g(x) = (inner)"
2. write f'(x)
3. write g'(x)
4. h'(x) = f'(g(x))·g'(x)
5. substitute, then simplify or factor

The helper letters are chosen **so they do not clash with the given function's name**: if the question is h(x), use f and g; if it is f(x), use h and g; if it is g(x), use f and h.

**Worked examples**
- a) (x² + 5)⁸: f = x⁸, g = x² + 5. f' = 8x⁷, g' = 2x. Result 8(x² + 5)⁷·2x = **16x(x² + 5)⁷**.
- b) (5x + 7)⁴: 4(5x + 7)³·5 = **20(5x + 7)³**.
- c) (3x² + 2x)^(3/2): f = x^(3/2), f' = (3/2)x^(1/2), g' = 6x + 2. Result (3/2)(3x² + 2x)^(1/2)(6x + 2) = (9x + 3)(3x² + 2x)^(1/2) = **3(3x + 1)(3x² + 2x)^(1/2)**.
- d) 1/(3x + 1)⁸: outer h(x) = 1/x⁸, h' = −8/x⁹, inner g = 3x + 1. Result −8/(3x + 1)⁹·3 = **−24/(3x + 1)⁹**. The last exponent is hard to read in the scan; 9 is correct.
- e) ∛(4 − x): f = ∛x, f' = (1/3)x^(−2/3) = 1/(3x^(2/3)), inner h = 4 − x, h' = −1. Result **−1/(3(4 − x)^(2/3))**.

---

### Day 8a: The Chain Rule Part II (Leibniz notation)

- **Recall:** y = f(g(x)) gives y' = f'[g(x)]·g'(x). Leibniz dy/dx means "the derivative of y with respect to x".
- **Derivation:**
  1. Let u = g(x), so y = f(u) = f(g(x)).
  2. dy/dx = (dy/du)·(du/dx). This is marked **"not required to prove"**.
  3. In bracket form: d[f(u)]/dx = d[f(u)]/du · du/dx.
  4. So d[f(g(x))]/dx = d[f(g(x))]/d[g(x)] · d[g(x)]/dx, which is y' = f'(g(x))·g'(x).

**Worked examples with u**
- **#1a (3x² − 2x)⁷**
  - Let u = 3x² − 2x and y = u⁷.
  - dy/dx = dy/du · du/dx = d(u⁷)/du · d(3x² − 2x)/dx = (7u⁶)(6x − 2).
  - = 7(3x² − 2x)⁶(6x − 2) = **14(3x² − 2x)⁶(3x − 1)**.
- **#1b √(5x² − x + 2)**
  - Let u = 5x² − x + 2 and y = u^(1/2).
  - Result (1/(2√u))(10x − 1) = **(10x − 1)/(2√(5x² − x + 2))**.

**The "proper" layout for tests: skip u.** The handout prints: "This will be the expected and proper notation for tests and the exam."

**#2a.**
`d(3x²−2x)⁷/dx = d(3x²−2x)⁷/d(3x²−2x) · d(3x²−2x)/dx = 7(3x²−2x)⁶·(6x−2) = 14(3x²−2x)⁶(3x−1)`

The notes go one step further: = 14x⁶(3x − 2)⁶(3x − 1), factoring x out of the inner bracket.

**#2b.** The same layout with d(√(5x² − x + 2))/d(5x² − x + 2) · d(5x² − x + 2)/dx. Result **(10x − 1)/(2(5x² − x + 2)^(1/2))**.

### Day 8b: Chain Rule With Power Rule

**Rule (boxed):** if y = [f(x)]ⁿ with n ∈ R, then **y' = n[f(x)]ⁿ⁻¹·f'(x)**. This is the one-line shortcut, written without the Leibniz step.

The three instruction modes used (the generator must support all three):

| Instruction | What is written |
|---|---|
| "Do not show the Leibniz notation" | one line: n(inner)ⁿ⁻¹·(inner)' |
| "Show the Leibniz notation for the differentiation step" | the d[(inner)ⁿ]/d(inner) · d(inner)/dx line first |
| "Do not simplify" | stop after the rule is applied |

**Worked examples**
- **#1a (3x + 1)⁷** → 7(3x + 1)⁶·3 = **21(3x + 1)⁶**
- **#1b ∛(4 − x)** = (4 − x)^(1/3) → (1/3)(4 − x)^(−2/3)(−1) = **−1/(3(4 − x)^(2/3))**
- **#2 (x² + 5)³(4x − 3), no Leibniz, do not simplify** → **[3(x² + 5)²·2x](4x − 3) + (x² + 5)³(4)**
- **#3 the same function, with Leibniz, simplified:**
  - dy/dx = [d(x² + 5)³/d(x² + 5) · d(x² + 5)/dx](4x − 3) + (x² + 5)³[d(4x − 3)/dx]
  - = 6x(x² + 5)²(4x − 3) + 4(x² + 5)³
  - = 2(x² + 5)²[3x(4x − 3) + 2(x² + 5)]
  - = **2(x² + 5)²(14x² − 9x + 10)**
- **#4 (x + 4)³(x − 3)⁶, Leibniz on both factors:**
  - 3(x + 4)²(x − 3)⁶ + 6(x + 4)³(x − 3)⁵
  - = 3(x + 4)²(x − 3)⁵[(x − 3) + 2(x + 4)]
  - = **3(x + 4)²(x − 3)⁵(3x + 5)**

**Simplifying method (used in every combined example):**
1. Pull out the GCF: the numeric GCF and each repeated base at its **lowest** power.
2. Expand what remains inside the square bracket and collect it.
3. Leave the answer fully factored.

---

### Day 9: The Chain Rule Part III (combinations)

**#1 (show the Leibniz step)**
- a) (x² − 5)⁷ → 7(x² − 5)⁶·2x = **14x(x² − 5)⁶**
- b) √((x² − x)³): first rewrite as (x² − x)^(3/2). Result **(3/2)(x² − x)^(1/2)(2x − 1)**.

**#2.** "Differentiate and simplify. Show the Leibniz notation **after** you have completed the differentiation." Part (i) is the derivative using prime notation. Part (ii) is the separate Leibniz version of the same step.

- **a) (3x − 5)⁴(2x² + 3)³**
  - (i) [4(3x − 5)³·3](2x² + 3)³ + (3x − 5)⁴[3(2x² + 3)²·4x]
    - = 12(3x − 5)³(2x² + 3)³ + 12x(3x − 5)⁴(2x² + 3)²
    - = 12(3x − 5)³(2x² + 3)²[(2x² + 3) + x(3x − 5)]
    - = **12(3x − 5)³(2x² + 3)²(5x² − 5x + 3)**
  - (ii) d[h(x)]/dx = d[(3x − 5)⁴]/d(3x − 5)·d(3x − 5)/dx·(2x² + 3)³ + (3x − 5)⁴·d[(2x² + 3)³]/d(2x² + 3)·d(2x² + 3)/dx.
- **b) (x² − 3)⁵/(x + 2)⁵.** Four methods are shown.
  - (i) Quotient rule:
    - {[5(x² − 3)⁴·2x](x + 2)⁵ − (x² − 3)⁵[5(x + 2)⁴]}/[(x + 2)⁵]²
    - = 5(x² − 3)⁴(x + 2)⁴[2x(x + 2) − (x² − 3)]/(x + 2)¹⁰
    - = 5(x² − 3)⁴(x + 2)⁴(x² + 4x + 3)/(x + 2)¹⁰
    - → boxed **5(x² − 3)⁴(x + 1)(x + 3)/(x + 2)⁶** (cancel, then factor the quadratic)
  - (ii) Leibniz version: [d(x² − 3)⁵/d(x² − 3)·d(x² − 3)/dx·(x + 2)⁵ − (x² − 3)⁵·d(x + 2)⁵/d(x + 2)·d(x + 2)/dx] **÷ (x + 2)¹⁰**. A ÷ sign is used, not a fraction bar.
  - (iii) "alternatively": rewrite as [(x² − 3)/(x + 2)]⁵. Chain rule outside and quotient rule inside: 5[(x² − 3)/(x + 2)]⁴·(x² + 4x + 3)/(x + 2)². Same answer.
  - (iv) "alternatively": rewrite as (x² − 3)⁵(x + 2)⁻⁵. Product + chain rules: 10x(x² − 3)⁴(x + 2)⁻⁵ − 5(x² − 3)⁵(x + 2)⁻⁶.
    - **Factor out the lowest (most negative) power** (x + 2)⁻⁶: 5(x² − 3)⁴(x + 2)⁻⁶[2x(x + 2) − (x² − 3)].
    - → 5(x² − 3)⁴(x + 2)⁻⁶(x + 1)(x + 3) → **positive-exponent form**.
- **c) (4x² + 7x + 1)³/(3x + 2)**
  - Quotient + chain: [3(4x² + 7x + 1)²(8x + 7)(3x + 2) − 3(4x² + 7x + 1)³]/(3x + 2)²
  - = 3(4x² + 7x + 1)²[(8x + 7)(3x + 2) − (4x² + 7x + 1)]/(3x + 2)²
  - = **3(4x² + 7x + 1)²(20x² + 30x + 13)/(3x + 2)²**
  - "Alternatively": as the product (4x² + 7x + 1)³(3x + 2)⁻¹, factoring out (3x + 2)⁻². Same answer.

---

### 2.10 Slips in the student's notes (do not copy them into site content)

| Where | Notes say | Correct |
|---|---|---|
| Day 2 ex a, substitution line | 3(2)² − 4(2) − 1 | 3(2)² **+** 4(2) − 1. The next line, 12 + 8 − 1 = 19, is right. |
| Day 2 ex c | applies Law 6 with a denominator limit of 0 | Law 6 does not apply. Argue numerator → 29, denominator → 0, so DNE. |
| Day 3 #6h, y = −4/√x | y' = −2x^(−3/2) = −2/∛(x²) | y' = **+2x^(−3/2) = 2/√(x³)**. There are two errors: the sign, and the radical conversion. |
| Day 5 #1a | −12x⁵ in the expansion, final 7x⁶ − 15x⁵ + 6x − 9 | −3x·5x⁴ = −15x⁵, so the final is **7x⁶ − 18x⁵ + 6x − 9** |
| Day 6 #5 conclusion | "horizontal at (−2, 1)" | f(−2) = −1 was computed on the line above, so **(−2, −1)** |
| Day 9 #2c, first method's last bracket | (20x + 36x + 13) | (20x² + 30x + 13). The "alternatively" version has it right. |
| Day 7 #1d final exponent | looks like 7 | **9** |

---

## 3. Test analysis: "Unit 1 Test – Derivatives" (5 pages, /50)

**Header instructions (paraphrased):**
- answer in the space provided
- solutions must show **good mathematical form**
- **show work for full marks**
- give **exact answers**
- **no calculators**

Not stated anywhere: time allowed, achievement-chart categories (no K/U, APP, TIPS or C labels on any question), formula sheet (none). Marks are shown in brackets per question. Page subtotals are 8 / 12 / 11 / 11 / 8.

| Q | Marks | Type | Structure / numbers pattern | Method expected (and what the 50/50 paper did) |
|---|---|---|---|---|
| 1 | 4 | Limit laws | lim as x → small integer of (linear)(cubic − constant); value −18 | Need not *name* laws, but must "clearly demonstrate the use of EACH" law. Product law, then sum/difference, then constant-multiple and power, then substitute (Laws 1 and 2). One law per line, as in Day 2. |
| 2 | 2 | Differentiability from a graph | V-shaped piecewise-linear graph (like 2\|x + 1\| − 2): one x on a straight segment, one x at the vertex | Two sentences with terminology: "a single unique tangent exists, so differentiable" vs "there is a **cusp**, so a unique tangent does not exist, so not differentiable at that point". "Proper mathematical terminology is expected." |
| 3 | 2 (1 + 1) | Domain | a) k√(x − a); b) c/(2√(x + b)) | Set-builder notation {x \| x ≥ a, x ∈ R} and {x \| x > −b, x ∈ R}. Note ≥ vs > when the root is in a denominator. (This topic is not in the scanned notes, so it was probably Day 1 or Day 2 Q1.) |
| 4 | 4 | **First principles** | f(x) = 1/(x − a), a a small integer | **"Include the formula used"**: write f'(x) = lim_{h→0}[f(x+h) − f(x)]/h first. Then: [1/(x+h−a) − 1/(x−a)]·(1/h) (**multiply by 1/h**, not a stacked fraction) → common denominator → (x − a − x − h + a) = −h → cancel h → substitute h = 0 → −1/(x − a)². Ends with "∴ f'(x) = …". |
| 5 | 5 (a, b, c) | Basic rules | a) coefficient·x^(−p/q); b) **a constant containing a radical** (like −4√19), a trap whose answer is 0; c) ∛(x^m) − k/xⁿ | Rewrite as powers, power rule, **simplify, positive exponents**. The student annotated b) "constant". |
| 6 | 3 | Chain rule **"using composite functions"** | (quadratic)^(3/4) | Day 7 layout: f(x) = …, let g(x) = x^(3/4), let h(x) = quadratic, "Thus f(x) = g(h(x))", g'(x), h'(x), f'(x) = g'(h(x))·h'(x). **Leave answer in factored form** (3(6x − 5)/(4(…)^(1/4))). |
| 7 | 5 | Tangent line, standard form | 2x²·√(x + 4) at x = −3 (chosen so that the root is √1) | Product rule (+ chain on the root), evaluate f'(−3) and f(−3), "∴ pt = (−3, 18), m = −3", slope formula, cross-multiply, **standard form**, boxed, ∴ sentence. |
| 8 | 3 | Chain rule **"using Leibniz notation"** | (cubic)^30 | d[g(x)]/dx = d[(inner)³⁰]/d(inner)·d(inner)/dx. Then **factor the numeric GCF out of the inner derivative** (15x² + 3 = 3(5x² + 1)), giving 90(…)²⁹(5x² + 1). |
| 9 | 3 | Horizontal tangents | quartic with fractional coefficients (¼x⁴ − ⅓x³ − 6x²) | f'(x) = 0, factor out x, factor the trinomial, giving x = −3, 0, 4. ∴ sentence. Only the x-values are asked for. |
| 10a | 4 | Product rule, **"Do NOT rewrite the original function before differentiating"** | (x⁻¹ − 2x)(3x⁻³ + 10) | Product rule with negative exponents. Expand, collect, positive exponents: −12/x⁵ + 12/x³ − 10/x² − 20. The teacher wrote **"re-order"** next to the answer, apparently about term order, but took no marks off. |
| 10b | 4 | Chain of a quotient, **factored form** | ((linear)/(linear))⁴ | Leibniz chain line, then the quotient rule for the inside: 4(…)³·(−5)/(2x − 1)², giving −20(3x + 1)³/(2x − 1)⁵. |
| 11 | 3 | **Abstract chain rule** | y = f([h(linear)]⁵), with f and h unknown differentiable functions | Four-factor Leibniz chain: d[f(…)]/d[(h(…))⁵] · d[(h(…))⁵]/d(h(…)) · d(h(…))/d(linear) · d(linear)/dx. Gives f'[(h(2x + 3))⁵]·5[h(2x + 3)]⁴·h'(2x + 3)·2, simplified to the coefficient 10. |
| 12 | 3 | Reasoning / explanation | f(x) = x·g(x) with g continuous at 0; show f'(0) = g(0) | The full-marks answer used the product rule: f' = g + xg', so f'(0) = g(0) + 0·g'(0) = g(0). ⚠ Strictly this assumes g is differentiable. The rigorous route is **first principles**: f'(0) = lim [h·g(h) − 0]/h = lim g(h) = g(0) by continuity. The site should teach the rigorous version and mention that the product-rule version was accepted. |
| 13 | 5 | **Proof of the quotient rule** | If a(x) = b(x)/c(x), then a' = (b'c − bc')/c² | Must **use the given letters** ("you may not replace them"). Steps: b = a·c, so b' = a'c + ac', so a' = (b' − ac')/c, substitute a = b/c, common denominator. This is the Day 6 proof exactly. |

**What earns communication / form marks.** The test does not label categories, so these are inferred from the instructions and the class conventions.
- Show every step. For Q1, each limit law has a visible step.
- **Write the definition (formula) first** for first principles.
- Use the **exact notation "as demonstrated in class"**: the composite-function layout for Q6, the Leibniz layout for Q8.
- Use correct **terminology** ("cusp", "unique tangent does not exist").
- Give the tangent in **standard form Ax + By + C = 0**.
- Give **positive exponents** and **factored form** when instructed.
- Give exact answers.
- Finish with a "**∴** …" concluding sentence. Every solution on the 50/50 paper ends this way.
- In proofs, use the given variable names.
- Never write the informal (fg)' = f'g + fg' mnemonic as working.

### Comparison with our three existing videos

1. **First principles (incl. conjugate for roots).**
   - The h-form definition matches what the notes use everywhere. The Day 3 proofs and test Q4 both use `lim_{h→0}`.
   - The tested function is **rational** (1/(x − a)), solved by the common-denominator method with "·(1/h)".
   - **The conjugate method does not appear in any of the 37 pages**, because Day 1 was not scanned. It was probably taught: Day 1 homework #2 and #3 were functions needing "rules we haven't developed yet", most likely a rational and a radical function. That is inference, not evidence.
   - Make sure the video **writes the formula first** (marks for it) and covers a 1/(x − a) rational example as well as the root/conjugate one.
   - Check that the video uses the h-form, not Δx or x → a. The class uses h only.
2. **Power rule (negative and fractional exponents).** Same approach as the notes:
   - rewrite radicals and reciprocals as powers
   - differentiate
   - express the final answer with **positive exponents**, usually back in radical form, e.g. 2/∜(x³), (3/2)√x
   - The notes introduce the rule only as a pattern (no proof). Constant and constant-multiple cases appear in the same lesson, plus the "constant that looks like a function" trap (−4√19, 2/3).
   - Before the chain rule is taught, the notes **expand or simplify first** for (3x + 2)² and (3x⁵)⁴.
3. **Quotient rule.**
   - Formula and notation: h'(x) = [f'(x)g(x) − f(x)g'(x)]/[g(x)]². This matches the standard form.
   - Expand and simplify the numerator; **leave the denominator factored**.
   - The **proof is via the product rule** (h·g = f, then solve for h'). It is examinable (5 marks), with whatever letters the question supplies.
   - If our video proves it from first principles, or via f·g⁻¹, that is a different method. Add or point to the product-rule proof.
   - The class uses the quotient rule for tangents, horizontal tangents (set the numerator to 0) and abstract functions.

### Product rule and chain rule treatment (the videos still to record)

- **Product rule video should include:**
  - the expand-vs-rule motivation
  - the boxed formula in f'(x)g(x) + f(x)g'(x) form (the informal mnemonic is "don't write on test")
  - the **first-principles proof with "adding zero"** (subtract and add f(x)g(x+h)), citing the sum and product limit laws
  - the extended triple-product rule f'gh + fg'h + fgh'
  - abstract versions (x⁴g(x))
  - negative-exponent products done **without rewriting first**
  - a tangent-line application
- **Chain rule: likely 2–3 videos.** The class teaches four *distinct written formats*, and the test names them explicitly:
  1. Decomposing composites (choose f and g so that each is easy to differentiate).
  2. The "**composite functions**" layout: let outer and inner, write both derivatives, then f'(g(x))·g'(x). Helper letters must not clash with the given function's name.
  3. **Leibniz** without u: d[(inner)ⁿ]/d(inner) · d(inner)/dx. This is "the expected and proper notation for tests and the exam". The u-substitution version is shown once, then dropped. The proof of dy/dx = dy/du·du/dx is "not required".
  4. The **power-chain shortcut** n[f(x)]ⁿ⁻¹·f'(x), with no Leibniz.

  Also needed:
  - combinations: product + chain, quotient + chain, chain of a quotient
  - **factoring out lowest powers**, including negative powers, for a fully factored final answer
  - the quotient-vs-negative-exponent alternatives
  - nested abstract chains (f(h(…)ⁿ))

---

## 4. Prerequisites and curriculum notes

**Assumed from earlier work (MCR3U / MHF4U and earlier):**
- exponent laws, including negative and rational exponents, and radical ↔ power conversion
- expanding polynomial products
- collecting like terms
- factoring: GCF (including GCFs that are binomial powers), simple trinomials, 3x² + 4x + 1 type
- solving polynomial equations by factoring (cubic with x factored out)
- rational expressions and common denominators
- fraction arithmetic (e.g. 149/27)
- function notation and composition f(g(x))
- domain in set-builder notation
- piecewise and absolute-value graphs
- equations of lines (slope formula, standard form)
- the MHF4U idea of average vs instantaneous rate of change (secant and tangent slopes)

**Limits** (direct substitution, DNE) and the **limit laws** are taught inside this unit (Day 2).

**Beyond (or above the minimum of) the Ontario MCV4U curriculum.** This is my reading of the 2007 MCV4U expectations: rate of change via limits, first principles for polynomials, verifying and applying the power, product and chain rules to polynomial, rational and radical functions.
- **The formal limit laws** (8 numbered laws applied step by step). The curriculum treats limits intuitively.
- **Proofs** of the constant-multiple, sum, product (first principles) and quotient (via product) rules. The curriculum asks students to *verify* rules, not prove them, and the proofs carry 5 marks on the test.
- **The quotient rule itself.** The curriculum names only the product and chain rules; rational functions can be done with product + chain. It is standard practice to teach it anyway.
- **First principles on a rational function** (and probably on roots, via the conjugate). The curriculum example set is polynomial.
- **Abstract chain/product rules** with unknown functions (Q11, Day 5 #4, Day 6 #3).
- **The f'(0) = g(0) reasoning question** (Q12).
- **Differentiability terminology** (cusp, discontinuity) is in scope at an intuitive level.

---

## 5. Skills for the practice generator

The difficulty scale is 1 (routine) to 4 (proof or multi-rule). "Mirror" describes the exact written method the generator's worked solution should show.

| # | Skill | Difficulty | Method to mirror |
|---|---|---|---|
| 1 | Evaluate a limit with the limit laws (polynomial, product, quotient, power/root) | 1–2 | One law per line, with the law shown (in practice mode, show it symbolically after "}"), then substitute (Laws 1 and 2). Include a DNE variant (nonzero/0) with the *correct* justification. |
| 2 | Differentiability from a graph (cusp/corner, jump discontinuity) | 1 | A two-sentence explanation using "unique tangent exists / does not exist" and "cusp" / "discontinuity", ending "∴ (not) differentiable at x = a". |
| 3 | Domain of root and reciprocal-root functions | 1 | Set-builder notation {x \| x ≥ a, x ∈ R}, strict > when the root is in the denominator. |
| 4 | Derivative from first principles: quadratic or cubic polynomial; k/(x − a) or k/(bx + c); √(x + a) | 2–3 | Write f'(x) = lim_{h→0}[f(x+h) − f(x)]/h first. Polynomial: expand f(x+h), cancel, factor h. Rational: [f(x+h) − f(x)]·(1/h), common denominator. Root: multiply by the conjugate. Cancel h, set h = 0, "∴ f'(x) = …". |
| 5 | Basic rules: constant (including radical constants like −4√19, 2/3), power with integer, negative and fractional exponents, constant multiple, sums | 1–2 | Rewrite radicals and reciprocals as powers, apply the power rule, give the **final answer with positive exponents** (radical form where natural). Simplify products of powers first (exponent laws). Any variable name (t, x). |
| 6 | Tangent line at a given x (polynomial, root, product, quotient) | 2–3 | Steps ①–④: m = f'(x), f'(a), f(a), slope formula m = (y − y₁)/(x − x₁), cross-multiply, standard form Ax + By + C = 0 with integer coefficients, ∴ sentence. Choose numbers so that roots evaluate exactly (e.g. √1). |
| 7 | Points with a given slope / horizontal tangents (polynomial, quotient) | 2 | Set f'(x) = m (or 0), factor (GCF, then trinomial), find y-values with exact fractions; for quotients set the numerator = 0. Answer as points or x-values as asked, with a ∴ sentence. |
| 8 | Product rule: poly × poly, root × poly, negative-exponent factors ("do not rewrite first"), triple products, abstract (xⁿ·g(x)) | 2–3 | f'(x)g(x) + f(x)g'(x) written out (never the mnemonic), then expand, collect and use positive exponents. Extended form f'gh + fg'h + fgh'. |
| 9 | Quotient rule: rational functions, abstract (xⁿ/g(x)), tangents, horizontal tangents | 2–3 | [f'g − fg']/g² with each factor in brackets; expand the numerator; **leave the denominator factored**. |
| 10 | Decompose a composite: find f and g with y = f(g(x)) | 1 | Choose the outer as a power, root or k/x and the inner as a polynomial; verify by writing f(inner). |
| 11 | Chain rule, "composite functions" layout | 2 | let outer = …, let inner = …, "Thus f(x) = g(h(x))", both derivatives, f' = g'(h(x))·h'(x), factored form. Pick helper letters that differ from the question's function name. |
| 12 | Chain rule, Leibniz layout | 2 | d[(inner)ⁿ]/dx = d[(inner)ⁿ]/d(inner) · d(inner)/dx, no u. Factor the numeric GCF from the inner derivative. |
| 13 | Power-chain shortcut, including roots and reciprocals of polynomials | 1–2 | n[inner]ⁿ⁻¹·(inner)' in one line; options "do not simplify" / "simplify"; positive-exponent final. |
| 14 | Combined rules: product + chain, quotient + chain, chain of a quotient | 3–4 | Apply the rules; then factor out the GCF and each base at its **lowest** power (including negative powers), simplify the bracket and factor the quadratic if possible. Offer "alternatively" solutions (quotient vs negative-exponent product vs chain-of-quotient). Optionally ask for the Leibniz line after the derivative. |
| 15 | Abstract chain rule with nested unknown functions (e.g. f(h(ax + b)ⁿ)) | 3 | A multi-factor Leibniz chain, one factor per layer, with constants collected at the front. |
| 16 | Proofs and reasoning: constant-multiple and sum rules (first principles + Law 3/4), product rule (first principles, "adding zero", Laws 4/5), quotient rule via the product rule with **supplied letters**, f'(0) = g(0)-type arguments | 3–4 | Follow the notes' proof steps exactly; use the given function names; first-principles argument for continuity-only hypotheses. |
