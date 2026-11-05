# Extra Calc Tests: "U1 notes" + "calc set 1" (Units 2–5)

Source: Drive folder "Extra Calc Tests".
- (a) **U1 notes**: folder `1_UklBCuoq2m9wYgA33nKsU5xocL_IJRP`
- (b) **calc set 1**: folder `1Ywc8sPLSJHJgfv3a5tavGCK-xee0x75a`, with subfolders Unit 2 `1CreaexwA-XNCTJD6D7u-0FRXyoWR7m2E`, Unit 3 `1fZHHEiM2ws8kuRPGJlbFqBDSkRL3coOy`, Unit 4 `1-p-2wp2ai6v6ktk7_1WxNi4LPYfY_GF1` and Unit 5 `1cU6Dwv1ZkDPb0Ux9yrVusIDP83M_pRuP`

These materials belong to other people (a student's notes, plus another student's marked tests) and were shared with the owner. Everything here is paraphrased. Note-example functions are restated only so the solution steps can be checked. **The site must not reuse these functions or the tests' questions verbatim.** Generate parallel items (section 5). Student names visible on the tests are deliberately left out.

All key answers below were re-checked with SymPy. Slips in the source are flagged **[slip]**.

---

## 1. Files read

Each listing returned one page (no `nextPageToken`) and contained exactly what was expected. U1 notes has 16 JPGs and no subfolders. calc set 1 has 4 subfolders (Unit 2–5) and no loose files. The subfolders hold 6 + 7 + 6 + 6 JPGs and no further subfolders.

For U1 screenshot 1, `read_file_content` returned garbled OCR. So **all 41 files were downloaded, decoded and viewed as images**. There is one page per file, and every one was viewed. The phone screenshots are 1080×2340 Instagram captures; each paper area was cropped into two halves, upscaled 2× and viewed. Top and bottom strips were cropped extra where a heading was cut off (screenshots 13, 15 and 16). The test photos are 4032×3024. Each was viewed full-page at 1350×1800, with zoom crops where needed: U2 p1 graphs and p4 mark annotations, U3 p1 title, U4 p1 and p5 tops, U5 p2 graph.

Local copies: `docs/curriculum/raw/extra-u1-notes/`, `raw/extra-set1-unit2/`, `raw/extra-set1-unit3/`, `raw/extra-set1-unit4/`, `raw/extra-set1-unit5/`. Originals are kept, with `view_*`, `crop*` and `z*` images alongside.

| # | File | Content | How read |
|---|---|---|---|
| U1-1 | Screenshot_…-17-13-619 | Unit 1 Day 2, limit example c) | text (garbled) → image |
| U1-2 | …-17-17-329 | Day 3 Basic Differentiation Rules (Q1–2, constant and power rules) | image |
| U1-3 | …-17-20-567 | Day 3 Q3–4: proofs of the constant-multiple and sum/difference rules | image |
| U1-4 | …-17-23-310 | Day 3 Q5, then homework redone with short cuts | image |
| U1-5 | …-17-25-867 | Day 3 Q6 a–i (negative/fractional exponents) | image |
| U1-6 | …-17-28-842 | Day 4 Q3: points with a given tangent slope | image |
| U1-7 | …-17-30-448 | Day 4 printed graph of the cubic, with the tangents drawn | image |
| U1-8 | …-17-31-815 | Day 5 The Product Rule (motivation, rule, verify) | image |
| U1-9 | …-17-33-162 | Day 5 Proof of Product Rule ("*test question"), Q1 a–b | image |
| U1-10 | …-17-34-396 | Day 5 Q2 tangent, Extended Product Rule, Q3, Q4 | image |
| U1-11 | …-17-35-583 | Day 6 The Quotient Rule, with proof | image |
| U1-12 | …-17-36-819 | Day 6 Q1–3 | image |
| U1-13 | …-17-38-118 | Day 6 Q4: tangent at x = 1 | image |
| U1-14 | …-17-39-384 | Day 6 Q5: horizontal tangents | image |
| U1-15 | …-17-40-616 | Day 7 Composite Functions. A corner of a Day-1-style sheet is visible underneath. | image |
| U1-16 | …-17-41-971 | Day 7 The Chain Rule Part I (a, b) | image |
| S1-U2 p1–6 | IMG_4990–4995 | **"CALCULUS #2 TEST: Derivatives"**, 6 pages, /60 (copy scored 57.5) | image ×6 |
| S1-U3 p1–7 | IMG_4983–4989 | **"CALCULUS #3 TEST: Implicit Differentiation & Related Rates"**, 7 pages, /60 (copy scored 95% = 57) | image ×7 |
| S1-U4 p1–6 | IMG_5182–5187 | **"CALCULUS #4 TEST"** (title cut off; it shows through mirrored on p2). Inverse functions, inverse trig, exp/log, L'Hôpital. 6 pages; the printed marks sum to 62. | image ×6 |
| S1-U5 p1–6 | IMG_5298–5303 | **"CALCULUS #5 TEST: Optimization"**, header "MCV 4UW F19", 6 pages, /60 (copy scored 58.5) | image ×6 |

**What these are.**
- **U1 notes** are another copy of the *same teacher handout series* as the main Unit 1 notes: "MCV 4UI", "Unit 1 Day N", the same headings and the same questions. It is probably a different year or student, because the printed homework references differ (see 2.8). The handwriting is a student's fill-in.
- **calc set 1** comes from a **different school/teacher**. The header is "MCV 4UW", term "F19". Tests are numbered "Calculus #2…#5", each out of 60, with "Excellent!" in red pen. The folder names "Unit 2…5" are that course's test numbers, *not* our Units 2–5 (see the mapping in section 3).

---

## 2. LESSON SEQUENCE (U1 notes, in the notes' order)

The screenshots cover only part of Day 2 and Days 3–7. Day 1 and most of Day 2 are absent. Days 8–9 (Chain Rule II/III) are absent. Headings below are the handouts' own.

**Notation used across these notes:**
- prime notation f'(x), y', g'(x), h'(t), G'(x)
- the first-principles definition in **h-form**: f'(x) = lim_{h→0} [f(x+h) − f(x)]/h
- composition written as (f∘g)(x) = f[g(x)], with square brackets
- the chain rule written h'(x) = f'[g(x)]·g'(x)

There is no Δx form and no x→a form. Leibniz dy/dx appears only in the Day-1 fragment (2.0).

### 2.0 Day-1 fragment (partly visible under U1-15; not otherwise in Drive)
A printed sheet shows these line starts: "The limit…", "The derivative…", "The process of find[ing the derivative]…", and "Possible derivative notations: f'(x), y', dy/dx". Beside dy/dx is a note saying **it is *not* a fraction** and is read as **"dee y by dee x"**. The rest is hidden. Use this as the notation slide for the first-principles lesson.

### 2.1 Unit 1 Day 2: limit evaluation with limit laws (only part c visible)
**Goal:** evaluate limits by applying numbered limit laws, and recognise when a law cannot be used. The law numbering matches the main notes: #1 constant, #2 lim x = a, #3 constant multiple, #4 sum/difference, #5 product, #6 quotient provided the denominator's limit ≠ 0.

**Worked example (c): lim_{x→7} (3x+8)/(x−7).**
1. **Check the denominator first.** lim(x−7) = lim x − lim 7 (law #4) = 7 − 7 (laws #2, #1) = 0. The notes bracket this as "checking denom".
2. "∴ limit law #6 can't be used since denom is 0."
3. Sketch y = (3x+8)/(x−7). VA x = 7, HA y = 3, x-int −8/3, y-int −8/7. Arrows show LHL → −∞ and RHL → +∞.
4. "LHL and RHL don't match ∴ limit does not exist."

**Method difference (important).** The main Unit 1 notes write 29/0, call it "undefined" and apply Law 6 anyway. *This* copy does it properly: test the denominator, refuse Law 6, then use one-sided behaviour from the graph. **Teach this version.**

### 2.2 Unit 1 Day 3: "Basic Differentiation Rules"
**Goal:** "short cuts" that replace first principles.

**Q1. By considering the shape of the graph, determine the derivative.**
- f(x) = 3 is a horizontal line. Its rate of change of y with respect to x is 0/1 = 0, so f'(x) = 0.
- y = −1 gives y' = 0. g(x) = 2/3 gives g'(x) = 0.
- **Constant Function Rule (boxed):** if f(x) = k, k ∈ ℝ, then f'(x) = 0. A margin note under k says "a number".

**Q2. Find f' for x², x³, x⁴.**
- x² is done by first principles: f'(x) = lim_{h→0}[f(x+h) − f(x)]/h, giving 2x. The other two show only dots, giving 3x² and 4x³.
- "Can you see a pattern?" leads to x⁵ → 5x⁴.
- **Power Rule (boxed):** if f(x) = xⁿ, n ∈ ℝ, then f'(x) = nxⁿ⁻¹. No proof is given.

**Q3 (marked "*test"). If f(x) = k·g(x), find f'(x): proof of the Constant Multiple Rule.**
1. Side note: f(x+h) = k·g(x+h).
2. f'(x) = lim [k·g(x+h) − k·g(x)]/h = lim k[g(x+h) − g(x)]/h.
3. Annotated "↓#3": = k·lim [g(x+h) − g(x)]/h = k·g'(x). The margin reads "g prime of x".
- **Boxed:** f(x) = k·g(x) ⇒ f'(x) = k·g'(x).

**Q4 (marked "*test"). If f(x) = p(x) + q(x), find f'(x): proof of the Sum/Difference Rule.**
1. Side note: f(x+h) = p(x+h) + q(x+h).
2. lim [p(x+h) + q(x+h) − [p(x) + q(x)]]/h, then regroup as lim [p(x+h) − p(x) + q(x+h) − q(x)]/h.
3. Split into lim [(p(x+h) − p(x))/h + (q(x+h) − q(x))/h].
4. Annotated "↓#4": = lim (p…)/h + lim (q…)/h = p'(x) ± q'(x).
- **Boxed:** f = p ± q ⇒ f' = p' ± q'.

**Q5. "Differentiate using the differentiation rules."** Top-margin mini-examples first:
- y = x = x¹ gives y' = 1x⁰ = 1.
- y = −x gives y' = −1.
- y = 7x gives y' = 7(1) = 7.

| part | f | work shown | answer |
|---|---|---|---|
| a | 11 | | 0 |
| b | x²⁴ | | 24x²³ |
| c | 5x² | 5(2x) | 10x |
| d | 4x³ − x + 9 | 4(3x²) − 1 + 0 | 12x² − 1 |
| e | 5x³ − 3x² + 7x + 8 | 5(3x²) − 3(2x) + 7 + 0 | 15x² − 6x + 7 |

Layout: write the coefficient times the bracketed power-rule result, and show "+0" for constants.

**"Now, let's look back to some of the homework from Day 1 now using short cuts!" (textbook pg. 195, #5 b, c, f, j):**
- g(x) = x² − 4: g' = 2x − 0 = 2x.
- h(t) = t² + 3t − 1: h'(t) = 2t + 3 − 0 = 2t + 3. A variable other than x is used.
- G(x) = 3x² − 2x + 1: G' = 3(2x) − 2 + 0 = 6x − 2.
- y = 2x − x²: y' = 2 − 2x.

A printed footnote says rules are still needed for "#6 abe and 7", so "stay tuned".

**Q6. "Differentiate. Write final answers with positive exponents."** A faint margin note says to write radicals in exponent form. d) is annotated "write with negative exponent".

**Method:** ① rewrite radicals and reciprocals as powers, ② apply the power rule term by term, ③ rewrite with positive exponents.

| part | f | rewrite | derivative → final |
|---|---|---|---|
| a | 2x⁻³ + 8x − 7 | | 2(−3x⁻⁴) + 8 − 0 = −6x⁻⁴ + 8 = −6/x⁴ + 8 |
| b | 8∜x | 8x^{1/4} | 8(¼x^{−3/4}) = 2x^{−3/4} = 2/x^{3/4} |
| c | √(x³) | x^{3/2} | (3/2)x^{1/2} = 3x^{1/2}/2 |
| d | 1/x | x⁻¹ | −x⁻² = −1/x² |
| e | 7x² − 4√x | 7x² − 4x^{1/2} | 7(2x) − 4(½x^{−1/2}) = 14x − 2x^{−1/2} = 14x − 2/x^{1/2} |
| f | 4/x³ | 4x⁻³ | 4(−3x⁻⁴) = −12x⁻⁴ = −12/x⁴ |
| g | (3x⁵)⁴ | **simplify first:** 3⁴(x⁵)⁴ = 81x²⁰ | 81(20x¹⁹) = 1620x¹⁹ |
| h | −4/√x | −4/x^{1/2} = −4x^{−1/2} | −4(−½x^{−3/2}) = 2x^{−3/2} = 2/x^{3/2} ✓. The main notes got this one wrong; this copy is right. |
| i | (3x+2)² | **expand first** with (a+b)² = a² + 2ab + b²: 9x² + 12x + 4 | 18x + 12 |

Note on g) and i): there is no chain rule yet, so the notes simplify or expand before differentiating.

### 2.3 Unit 1 Day 4: Equations of tangents (only Q3 and the graph page visible)
**Q3.** At what point(s) does y = x³ + 2x² − x + 5 have tangent(s) with slope −2?
1. Let f(x) = …; m = f'(x) = 3x² + 4x − 1.
2. Set −2 = 3x² + 4x − 1, so 0 = 3x² + 4x + 1.
3. Factor by decomposition (side note: S = 4, P = 3): 3x² + 3x + x + 1 = (3x+1)(x+1). So x = −1/3 or x = −1, labelled "2 points".
4. y = f(−1/3) = −1/27 + 2/9 + 1/3 + 5. Over a common denominator: (−1 + 6 + 9 + 135)/27 = 149/27.
5. y = f(−1) = −1 + 2 + 1 + 5 = 7.
6. "∴ the tangents have a slope of −2 at the points (−1/3, 149/27) and (−1, 7)."

**Boxed side examples (0, 1 or 2 solutions):**
- f(x) = ⅓x³ + x² − x + 1: f' = x² + 2x − 1 = −2 gives (x+1)² = 0, so x = −1. **"1 point".**
- f(x) = ⅓x³ + x² + 3x − 2: f' = x² + 2x + 3 = −2 gives x² + 2x + 5 = 0. The quadratic formula gives (−2 ± √(−16))/2: **"no real solution", "0 points".**

**Graph page:** the printed cubic y = x³ + 2x² − x + 5 on a grid, with short tangent segments drawn near x = −1 and x = −1/3.

The main notes show the full Day 4 method, with tangent lines in **standard form** via the slope formula m = (y − y₁)/(x − x₁), cross-multiplied. Days 5 and 6 here use the same method (2.4, 2.5).

### 2.4 Unit 1 Day 5: "The Product Rule"
**Motivation.** Take p(x) = (x²+2)(x+5).
- Expand: x³ + 5x² + 2x + 10, so p' = 3x² + 10x + 2.
- As two functions: f = x² + 2, g = x + 5, f' = 2x, g' = 1.
- Handwritten: "**Note: p'(x) ≠ f'(x)·g'(x)**".

**Boxed:** if p(x) = f(x)·g(x), then p'(x) = f'(x)·g(x) + f(x)·g'(x). "Easier to remember": (fg)' = f'g + fg' = f'g + g'f.
- The main notes add "informal, don't write on test". This copy has no such remark and uses (fg)' = f'g + g'f in side work.

**Verify:** f' g + g' f = 2x(x+5) + 1(x²+2) = 2x² + 10x + x² + 2 = 3x² + 10x + 2 ✓.

**Proof of the Product Rule ("*test question"):**
1. p(x+h) = f(x+h)g(x+h), and p'(x) = lim [f(x+h)g(x+h) − f(x)g(x)]/h.
2. **Add and subtract f(x)g(x+h).** A side doodle shows the grouping [f(x+h) − f(x)]·g(x+h).
3. Split into two fractions, then "↓#4" (sum law): lim [(f(x+h) − f(x))/h · g(x+h)] + lim [f(x)·(g(x+h) − g(x))/h].
4. "↓#5" (product law): lim (f(x+h) − f(x))/h · lim g(x+h) + lim f(x) · lim (g(x+h) − g(x))/h.
5. Result: f'(x)g(x) + f(x)g'(x). Continuity of g is used implicitly (lim g(x+h) = g(x)).

**Layout convention: a "side work" box.** List f, f', g, g' and the rule (fg)' = f'g + g'f in a box at the left, then write the main line.

**Q1a.** h(x) = (x² − 3x)(x⁵ + 3). The notes label f and g above the factors.
- Side work: f' = 2x − 3, g' = 5x⁴.
- h' = (2x−3)(x⁵+3) + 5x⁴(x²−3x) = 2x⁶ + 6x − 3x⁵ − 9 + 5x⁶ − 15x⁵ = **7x⁶ − 18x⁵ + 6x − 9**. Correct here; the main notes' copy has a slip.

**Q1b.** y = (√x + 1)(3x² − 5x), rewritten as (x^{1/2} + 1)(3x² − 5x).
- Side work: f' = ½x^{−1/2}, g' = 6x − 5.
- y' = ½x^{−1/2}(3x² − 5x) + (6x − 5)(x^{1/2} + 1) = (3/2)x^{3/2} − (5/2)x^{1/2} + 6x^{3/2} − 5x^{1/2} + 6x − 5 = **(15/2)x^{3/2} + 6x − (15/2)x^{1/2} − 5**.

**Q2.** Tangent to y = (x³ − 5x + 2)(3x² − 2x) at (1, −2).
- Side work: f' = 3x² − 5, g' = 6x − 2.
- m = h'(x) = (3x²−5)(3x²−2x) + (6x−2)(x³−5x+2).
- **Substitute x = 1 directly, without expanding** (differs from the main copy, which expands first): m = (3−5)(3−2) + (6−2)(1−5+2) = (−2)(1) + (4)(−2) = −10.
- Line: −10 = (y+2)/(x−1), so −10x + 10 = y + 2, so **0 = 10x + y − 8**.
- "∴ the eq'n of the tangent at (1, −2) is 0 = 10x + y − 8."

**Extended Product Rule (boxed, derived by grouping gh):** (fgh)' = f'(gh) + f(gh)' = f'gh + f[g'h + gh'] = **f'gh + fg'h + fgh'**.

**Q3.** y = x(4x−1)(6x+3). The side work is labelled "optional": f = x, g = 4x − 1, h = 6x + 3, with f' = 1, g' = 4, h' = 6.
- y' = 1(4x−1)(6x+3) + x(4)(6x+3) + x(4x−1)(6) = (24x² + 6x − 3) + (24x² + 12x) + (24x² − 6x) = **72x² + 12x − 3**. The middle line in the scan shows "+3" where it should be −3; the final answer is right.

**Q4 (abstract).**
- a) h(x) = x⁴·g(x): h' = 4x³g(x) + x⁴g'(x) = **x³[4g(x) + xg'(x)]**. This copy factors; the main copy does not.
- b) f(x) = (2x+1)·h(x): f' = 2h(x) + (2x+1)h'(x) = **2h(x) + 2xh'(x) + h'(x)**. The side work renames the factors g = 2x + 1 and k = h(x), so the letters don't clash.

### 2.5 Unit 1 Day 6: "The Quotient Rule"
**Boxed:** if h(x) = f(x)/g(x), then h'(x) = [f'(x)g(x) − f(x)g'(x)]/[g(x)]². "Easier to remember": (f/g)' = (f'g − fg')/g² = (f'g − g'f)/g².

**\* Proof: via the product rule, not first principles.**
1. h = f/g, so h(x)g(x) = f(x).
2. "Take derivative of both sides": h'g + hg' = f'.
3. "Isolate h'(x)": h'g = f' − hg'.
4. "Sub h(x) = f(x)/g(x)": h'g = f' − (f/g)g'.
5. Common denominator: h'g = f'g/g − fg'/g = (f'g − fg')/g.
6. "÷ g(x)": h' = (f'g − fg')/[g]².

**This differs from the common alternatives** (a first-principles proof, or f·g⁻¹ with the chain rule), and it is the version the main test examines. It matches the main notes.

**Q1.** h(x) = (3x−4)/(x²+5).
- Side work: f = 3x − 4, f' = 3, g = x² + 5, g' = 2x, (f/g)' = (f'g − g'f)/g².
- h' = [3(x²+5) − 2x(3x−4)]/(x²+5)² = (3x² + 15 − 6x² + 8x)/(x²+5)² = **(−3x² + 8x + 15)/(x²+5)²**.
- The margin says **"factor if possible"**.

**Q2.** y = (x² + 2x − 3)/(x³ + 1).
- y' = [(2x+2)(x³+1) − 3x²(x²+2x−3)]/(x³+1)².
- Numerator: 2x⁴ + 2x + 2x³ + 2 − 3x⁴ − 6x³ + 9x² = −x⁴ − 4x³ + 9x² + 2x + 2.
- **The denominator is written factored as (x+1)²(x²−x+1)²** (sum of cubes). The main copy leaves (x³+1)².

**Q3.** f(x) = x⁴/g(x). The quotient's numerator is renamed h = x⁴ to avoid a clash with f.
- f' = [4x³g(x) − x⁴g'(x)]/[g(x)]² = **x³[4g(x) − xg'(x)]/[g(x)]²**.

**Q4.** Tangent to y = (x²+2)/(3−2x) at x = 1.
- Let f(x) = …. Side work: g = x² + 2, g' = 2x, h = 3 − 2x, h' = −2, (g/h)' = (g'h − gh')/h².
- m = f'(x) = [2x(3−2x) − (−2)(x²+2)]/(3−2x)².
- **Substitute directly:** m = f'(1) = [2(3−2) + 2(1+2)]/(3−2)² = (2+6)/1 = 8.
- y = f(1) = 3/1 = 3, so the point is (1, 3).
- Line: 8 = (y−3)/(x−1), so 8x − 8 = y − 3, so **8x − y − 5 = 0**.
- "∴ the eq'n of the tangent line at x = 1 is 8x − y − 5 = 0."

**Q5.** Find the point(s) where the tangents to f(x) = (x²+4x+3)/(x²+4x+5) are **horizontal** ("horizontal" is highlighted in the notes).
- m = f'(x) = [(2x+4)(x²+4x+5) − (2x+4)(x²+4x+3)]/(x²+4x+5)².
- **Factor out (2x+4):** (2x+4)[(x²+4x+5) − (x²+4x+3)] = (2x+4)(2). So m = (4x+8)/(x²+4x+5)².
- Set 0 = (4x+8)/(…)², so 0 = 4x + 8 and x = −2 (boxed).
- y = f(−2) = (4−8+3)/(4−8+5) = −1/1 = −1 (boxed).
- "∴ the tangent is horizontal at (−2, −1)."

This copy uses the factoring shortcut and gets the correct y. The main copy expands everything and slips to (−2, 1).

### 2.6 Unit 1 Day 7: "Composite Functions"
**Definition (printed):** a composite function is made up (composed) of other functions. (f∘g)(x) = f[g(x)], read "f of g at x". The notes annotate f as the **outer function** and g(x) as the **inner function**.

**Q1. Find f and g so that y = f[g(x)].**
- a) √(3x³ − 7): f(x) = √x = x^{1/2} and g(x) = 3x³ − 7. Verify: y = f[g(x)] = f(3x³ − 7) = √(3x³ − 7). (The handwriting writes the inner function as 3x²−7 [slip]; the question has 3x³.)
- b) 3/(2x²+1): f(x) = 3/x = 3x⁻¹ and g(x) = 2x² + 1.
- c) (2x³ + 5x² + 7)⁵: f(x) = x⁵ and g(x) = 2x³ + 5x² + 7. (The handwriting has "2x⁵" [slip].)
- d) ∛(x+5): rewrite as (x+5)^{1/3}, so f(x) = x^{1/3} and g(x) = x + 5.

**Printed tip:** "Remember: Choose f and g so that you can easily take the derivative!"

### 2.7 Unit 1 Day 7: "The Chain Rule Part I"
"The chain rule is used to differentiate composite functions."

**Boxed:** if f and g are differentiable and h(x) = f(g(x)), then **h'(x) = f'[g(x)]·g'(x)**.

**Margin (inked): "Mandatory – function notation".** In Part I the student must use the f/g function-notation layout. Leibniz comes in Part II, which is not in this folder.

**Layout, in this order:**
1. f(x) = outer, f'(x) = …
2. g(x) = inner
3. f'[g(x)] = f'(inner) = …
4. g'(x) = …
5. h(x) = f[g(x)], so h'(x) = f'[g(x)]·g'(x)
6. Substitute and simplify.

**Examples:**
- a) (x²+5)⁸: f = x⁸, f' = 8x⁷, g = x² + 5, f'[g(x)] = 8(x²+5)⁷, g' = 2x. h' = 8(x²+5)⁷·2x = **16x(x²+5)⁷**.
- b) (5x+7)⁴: f = x⁴, f' = 4x³, g = 5x + 7, g' = 5, f'[g(x)] = 4(5x+7)³. y' = 4(5x+7)³·5 = **20(5x+7)³**.

### 2.8 Differences between this copy and the main Unit 1 notes
| Topic | This copy (extra U1) | Main Unit 1 copy |
|---|---|---|
| Day 2 c) DNE limit | Checks the denominator first; Law #6 "can't be used"; graph with one-sided limits | Writes 29/0 "undefined" under Law 6 |
| Day 3 homework refs | "Pg. 195 #5 b c f j"; footnote "#6 abe and 7" | "#1 a–d, #2, #3" |
| Day 3 Q6 h | Correct, 2/x^{3/2} | Wrong |
| Proofs | Constant-multiple, sum, product and quotient proofs flagged "*test" / "*test question" / "*" | Not flagged that way |
| (fg)' mnemonic | Used freely in side work | "informal, don't write on test" |
| Day 5 Q1a | Correct | Slip |
| Day 5 Q2 tangent | Substitutes x = 1 into the unexpanded product rule | Expands first |
| Day 5 Q4a | Factored x³[…] | Unfactored |
| Day 6 Q2 denominator | (x+1)²(x²−x+1)² | (x³+1)² |
| Day 6 Q5 | Factors out (2x+4); correct (−2, −1) | Expands; slip (−2, 1) |
| Day 4 | Extra boxed 0-point and 1-point cases | Two other tangent examples |
| Day 7 chain rule | "Mandatory – function notation" | Same layout |

**Recommendation:** where the copies differ, the site should follow *this* copy's methods (denominator check, factor before solving, substitute before expanding). They are more correct and quicker.

**Worked-example count (U1 notes):** about **51 worked items**, plus 3 margin mini-examples.
- Day 2: 1
- Day 3: 26 (3 + 3 + 2 proofs + 5 + 4 + 9)
- Day 4: 3
- Day 5: 9 (motivation/verify, proof, 2 + 1 + extended rule + 1 + 2)
- Day 6: 6 (proof + 5)
- Day 7: 6 (4 composite + 2 chain)

---

## 3. TEST analysis: "calc set 1" (other school, "MCV 4UW F19", tests "Calculus #2–#5")

**Mapping to our units.**

| Set-1 test | Topics | Our unit |
|---|---|---|
| #2 Derivatives | First principles, differentiability, derivative rules, **trig derivatives incl. tan** | Unit 1 + Unit 5.5 (trig) |
| #3 Implicit Differentiation & Related Rates | Higher derivatives, motion, implicit differentiation, related rates | Unit 2 |
| #4 (inverse/exp/log) | Exp/log derivatives, logarithmic differentiation, Newton's cooling, **inverse functions, inverse trig, L'Hôpital** | Unit 3, plus a lot beyond MCV4U |
| #5 Optimization | Closed-interval extrema with trig and exponential functions, EVT, word problems | Unit 4 |

Calculus #1 (presumably limits) is not in the folder, and **there is no curve-sketching test** (our Unit 5).

**Common features of all four tests:**
- No K/U, APP, TIPS or C labels anywhere. Marks appear in brackets in the margin, with page subtotals in red.
- Time is not stated. There is no formula sheet: geometry formulas, trig identities and derivative rules are all assumed known.
- Header instructions on every test (paraphrased): show good mathematical form; clearly explain solutions (#4 adds "as demonstrated in class"); show work for full marks; positive exponents. #3 and #5 add exact answers unless told otherwise.
- Calculators: **not permitted on #2 and #3; permitted on #4 and #5.**
- Question formats beyond plain "differentiate":
  - **True/False with justification or counterexample** (#2, #4, #5)
  - **multiple choice** (#2)
  - **proofs** of rules, either with given function names or by implicit differentiation (#2, #4)
  - **"state the theorem"** (#5)
  - graph-reading items: sketch f' from f; differentiability from graphs; inverse sketch; sketch a function meeting conditions; read extrema off a graph

### 3.1 Calculus #2 Test: Derivatives (6 pp, 14 questions, **60 marks**, no calculator)
| Q | Marks | Type | Paraphrase and expected method | Answer |
|---|---|---|---|---|
| 1 | 4 | First principles, reciprocal root | f = 1/√x. Write the h-definition. Common denominator → multiply by the conjugate (√x + √(x+h)) → numerator −h → cancel h → h = 0. | −1/(2x^{3/2}) |
| 2 | 3 | Differentiability from graphs, 2 graphs | (i) a hole (removable discontinuity) at x = 1; (ii) an arch graph on a closed domain [−5, 3] with a cusp at x = −1. State why not differentiable, naming each point. | (i) removable discontinuity at x = 1; (ii) endpoints x = −5 and 3, cusp at x = −1 |
| 3 | 4 | Sketch f' from f | f has a **vertical tangent at x = −3**, a max near −1, an inflection, and a min near 3. The f' sketch needs a **vertical asymptote at x = −3** (teacher added it in red; the copy lost 1 mark for omitting it), zeros at the turning points, and correct signs. | |
| 4 | 5 | Piecewise differentiability at the join | Quadratic piece for x ≤ −1, cubic piece for x > −1. ① Continuity: LHL, RHL and f(−1) all equal 1. ② Differentiate each piece and compare one-sided limits of f': 6 vs −3. | "Not differentiable at x = −1, differentiable elsewhere" |
| 5 | 4 | T/F (a, b) | a) A limit of the form [g(x) − g(2)]/(x − 2) for g = x⁵ is g'(2) = 80: **True**, recognising the definition. b) "d²y/dx² = (dy/dx)²": **False**, counterexample y = x³ gives 6x ≠ 9x⁴. | |
| 6 | 4 | Proof of the product rule with **given names m(x), n(x)**; the start is given | Must use the names given, show limit laws properly (naming them not needed). Add/subtract m(x)n(x+h) → split → product of limits → Q.E.D. | |
| 7 | 5 | Differentiate "as written" | a) A product of two binomials of negative powers, (v³ − 2v)(v⁻⁴ + v⁻²); the product rule is required, with positive exponents but not one fraction: 1/v² + 6/v⁴ + 1. b) Abstract t²/f(t), factored: t[2f(t) − tf'(t)]/[f(t)]². | |
| 8 | 5 | Tangent line in **standard form**, trig product | f = sin x·cos²x at (π/4, 1/(2√2)). Leibniz chain step d(cos²x)/d(cos x)·d(cos x)/dx. f' = cos³x − 2sin²x cos x, f'(π/4) = −1/(2√2), using the special triangle. Slope formula, cross-multiply. The copy wrote x + 2√2y − π/4 − 1 = 0 and got 4/5. The red circle on "standard form" suggests integer coefficients were expected: 4x + 8√2y − π − 4 = 0. | |
| 9 | 2 | Multiple choice ×2 | a) Periodic arches with cusps: which statement is true? **Continuous everywhere** (not differentiable everywhere, not even, f' not bounded in [0, 1]). b) h = f∘g twice differentiable: h'' = f'(g)·g'' + (g')²·f''(g). | |
| 10 | 3 | Chain rule by the "composition of functions approach" | (cubic trinomial)⁵. List f, f', g, g', **f'[g(x)]**, then y' = f'(g(x))·g'(x). The copy lost 0.5 for not writing f'[g(x)] as its own line (teacher added it in red). | 5(3x²+2)(x³+2x−1)⁴ |
| 11 | 3 | Special trig limit | lim sin(3x)/sin(2x) at 0. Rewrite as (sin 3x/3x)·(2x/sin 2x)·(3/2) with substitutions u = 3x, r = 2x, and use lim sin u/u = 1. | 3/2 |
| 12 | 3 | Product rule backwards with values at π/3 | Given f, f', g and h' at a point, solve h' = f'g + fg' for g'. Exact surds. | −√3/2 |
| 13 | 4 | Triple chain with **Leibniz notation required** | sin(tan(cos x)), with dy/dx = d(sin u)/du · d(tan v)/dv · d(cos x)/dx. | −sin x·sec²(cos x)·cos(tan(cos x)) |
| 14 | 3+4+4 | **Single fraction, positive exponents, factored** | a) Cube-root quotient ∛x/(1+∛x) → 1/[3x^{2/3}(1+∛x)²]. b) Product of two powers (2x−3)⁴(x²+x−3)⁵: factor the GCF (2x−3)³(x²+x−3)⁴ and simplify the bracket to 28x² − 12x − 39. c) Square root of a rational function: split as (2x+1)^{1/2}/(x²−1)^{1/2}, quotient + chain, then clear the compound fraction to (−x²−x−1)/[(x²−1)^{3/2}√(2x+1)]. | |

**Differences from our main Unit 1 test** (/50, no labels, no calculator):
- Set 1 is longer (/60).
- It mixes in **trig derivatives (sin, cos, tan/sec²), a special trig limit, piecewise differentiability, an f-to-f' sketch, MC and T/F, and h''**.
- It demands Leibniz notation on chain steps, which the main Unit 1 does not.
- The main test examines the *quotient* proof (via the product rule); this one examines the *product* proof with new letters.

### 3.2 Calculus #3 Test: Implicit Differentiation & Related Rates (7 pp, 9 questions, **60 marks**, no calculator, exact answers)
| Q | Marks | Type | Paraphrase, method and answer |
|---|---|---|---|
| 1 | 3 | Second derivative of a rational function | x²/(1+2x): find and simplify f''. The copy scored **0/3**: it used + instead of − in the quotient rule and dropped the denominator. Correct: f' = 2x(1+x)/(1+2x)², then **f'' = 2/(1+2x)³**. Factor (1+2x) out of the numerator before simplifying. |
| 2 | 4 | nth derivative pattern | xⁿ: the first, second and third derivatives with consistent notation (prime **or** Leibniz, the student's choice, but consistent), then complete "f⁽ⁿ⁾(x) = n!". |
| 3 | 2+1+3+2 | Particle motion | Cubic s(t) on 0 ≤ t ≤ 6. a) At rest: v = 3t² − 18t + 15 = 0, so t = 1, 5. b) Direction at t = 2: v(2) = −9 < 0, so backward. c) **Total distance in the first 5 s:** split at the rest times and sum the absolute displacements \|s(1) − s(0)\| + \|s(5) − s(1)\| = 7 + 32 = 39 m. d) At t = 4: a = 6 m/s², v = −9 m/s; opposite signs, so **slowing down**, with the reason stated. |
| 4 | 5 | Implicit tangent with **Leibniz required "as demonstrated in class"** | sin(x+y) = 2x − 2y at (π, π). Steps: d(sin(x+y))/d(x+y)·d(x+y)/dx = d(2x)/dx − d(2y)/dy·dy/dx, giving cos(x+y)(1 + y') = 2 − 2y'. Collect y': y' = (2 − cos(x+y))/(cos(x+y) + 2). At (π, π) this is 1/3. Slope formula, so **x − 3y + 2π = 0**. |
| 5 | 6 | Show d²y/dx² = −81/y³ for an ellipse 9x² + y² = 9 | y' = −9x/y = −9xy⁻¹. Differentiate as a **product** (−9x)(y⁻¹) with the chain step d(y⁻¹)/dy·dy/dx, substitute y', get a common denominator −9(y² + 9x²)/y³, then **substitute the original equation** (= 9). |
| 6 | 7 | Related rates, sphere | Volume rate given in m³/min. Find dr/dt at t = 12 min. **Extra step:** V at time t is V₀ + (dV/dt)·t = 36π, so r = 3. dV/dt = 4πr²·dr/dt, giving dr/dt = 1/12 m/min, "increasing". |
| 7 | 8 | Related rates, cone (diagram required) | Height 30, top radius 6, inflow 10 cm³/s, at depth 20. Similar triangles r = h/5, so V = πh³/75 and dV/dt = (π/25)h²·dh/dt. dh/dt = **5/(8π) cm/s**, increasing. |
| 8 | 10 | Two ships (diagram + let statements) | A is 25 km west moving east at 5; B moving south at 10; after 2 h. Use **signed positions**: x = −25 + 5t, y = 0 − 10t. Then x² + y² = c², 2x·x' + 2y·y' = 2c·c'. At t = 2: x = −15, y = −20, c = 25 (−25 inadmissible). c' = **5 km/h, increasing**. |
| 9 | 9 | Shadow (diagram + let statements) | Pole 15 ft, man 6 ft, walking at 5 ft/s. Similar triangles (x − y)/x = 6/15, so 15y = 9x. Differentiate: dx/dt = **25/3 ft/s**. The 40 ft distance is a **distractor**; note it. |

**Communication template printed before Q6–9 (what earns the form marks):**
- "Find: ___ at the instant ___" (units)
- "Given: ___" (units)
- an equation
- a full algebraic solution with an exact answer
- any extra calculations needed (e.g. r from V)
- a **sentence conclusion with units that must use the word "increasing" or "decreasing"**

Diagrams and let statements are required only where the question says so: Q6 neither; Q7 a diagram; Q8 and Q9 both. Inadmissible roots are rejected in writing. The Leibniz chain step d(V)/dr·dr/dt is written out each time.

**Differences from our main Unit 2 test** (/50, no calculator, Find/Given header):
- This one is /60.
- It adds an **nth-derivative/n! item**, an **implicit second derivative with back-substitution**, and **total distance with a direction change**.
- It uses trig in the implicit equation and has a shadow problem.
- Its "increasing/decreasing" wording requirement is explicit.

### 3.3 Calculus #4 Test: inverse, exponential and logarithmic functions (6 pp; marks printed sum to 62; calculator permitted)
There is no Q10: numbering jumps from 9 to 11. Q1b also has a whited-out phrase, so the teacher edited an older version.

| Q | Marks | Type | Paraphrase, method and answer |
|---|---|---|---|
| 1 | 5+5 | Newton's law of cooling (°F) | Initial temp, room temp, and temp after 2 min. a) T(t) − Tₛ = (T₀ − Tₛ)e^{kt}; solve k = ln(ratio)/2; rewrite T = 70 + 110(19/22)^{t/2}. b) Solve for the time to reach a target temperature with ln, to 1 decimal place: ≈ 10.8 min. Sentence conclusion. |
| 2 | 1 | Sketch the inverse on the same grid | Reflect in y = x. |
| 3 | 5 | One-to-one, inverse, verify | Cubic 2x³ − 1. a) Show one-to-one: x₁ ≠ x₂ ⇒ g(x₁) ≠ g(x₂). b) "Exchange variables", then solve: ∛((x+1)/2). c) Verify with a **cancellation equation** g(g⁻¹(x)) = x. |
| 4 | 5 | Inverse value and its derivative | f = x³ − 5. a) f⁻¹(3) by solving f(a) = 3: a = 2. b) (f⁻¹)'(3) = 1/f'(f⁻¹(3)) = 1/12. |
| 5 | 4 | Prove d/dx cos⁻¹x = −1/√(1−x²) | cos y = x; implicitly, −sin y·y' = 1. Find sin y with **triangles in QI and QII**; the negative root is inadmissible on [0, π]. |
| 6 | 2 | Table and sketch of y = arcsin x | 5 points at x = −1, −½, 0, ½, 1; label both axes in π units. |
| 7 | 3 | Exact csc(arccos(4/5)) with a quadrant sketch | Let θ = arccos(4/5), x = 4, r = 5, y = 3: **5/3**. The teacher noted that x > 0 means only QI applies. |
| 8 | 4+4 | Limits, some needing L'Hôpital | a) **Exponential ratio as x → −∞**: divide by the dominant e^{−4x}, limit **1**. The copy divided by the wrong exponential, got −1 and lost marks. b) sin⁻¹x/(2x) at 0 by L'H: ½. c) A factorable rational at −2: **factor, don't L'H**, giving 7/4. d) ln x/√x at ∞ by L'H: 0. The instructions warn that L'H cannot be used in all cases. |
| 9 | 3 | Prove d/dx logₐx = 1/(x ln a) | aʸ = x; implicitly, aʸ ln a·y' = 1; substitute aʸ = x. |
| 11 | 3 | Find a parameter | f = cx + ln(cos x) with f'(π/4) = 6 given. f' = c − tan x, so c = 7. |
| 12 | 2 | ln\|quadratic\| + restrictions | 2x/((x−1)(x+1)), x ≠ ±1 |
| 13 | 3 | ln of a quotient | **Expand with log laws first**: 5 ln(2x+1) − ½ ln(x²+1). Differentiate, then one fraction: (8x² − x + 10)/[(x²+1)(2x+1)]. |
| 14 | 3 | 4ˣ·log₄x, factored, natural logs only | Product rule with (bˣ)' = bˣ ln b and (log_b x)' = 1/(x ln b); convert log₄x = ln x/ln 4. Result 4ˣ(x ln4 ln x + 1)/(x ln 4). |
| 15 | 6 | Implicit tangent with exponentials (Leibniz required) | xeʸ + yeˣ = 1 at (0, 1). y' = −(eʸ + yeˣ)/(xeʸ + eˣ) = −e − 1 at the point, giving **(e+1)x + y − 1 = 0**. |
| 16 | 3 | Logarithmic differentiation | xˣ: ln y = x ln x, so y' = **xˣ(ln x + 1)**. |
| 17 | 1 | T/F about L'Hôpital misuse | A trig ratio at π⁻ that is **not indeterminate** (0/2), so the claimed +∞ is false: the limit is 0. |

**Differences from our main Unit 3 test** (exp/log, /50, no calculator):
- About half of this test is **beyond MCV4U**: inverse functions and (f⁻¹)', inverse trig graphs, derivatives and exact values, L'Hôpital, and the general logₐ proof.
- Calculators are allowed.
- Newton's cooling appears (exponential modelling).
- Overlapping skills: ln|u| with restrictions, log-law expansion before differentiating, bˣ and log_b x, logarithmic differentiation, implicit tangent.

### 3.4 Calculus #5 Test: Optimization (6 pp, 8 questions, **60 marks**, calculator permitted, exact unless told otherwise)
| Q | Marks | Type | Paraphrase, method and answer |
|---|---|---|---|
| 1a | 6 | Abs extrema of a rational on a closed interval | 3x²/(x−3) on [−4, 2]. f' = 3x(x−6)/(x−3)²; x = 6 is inadmissible (outside the interval); x ≠ 3. Test the critical point and the endpoints, y to 2 dp: min −12 at x = 2, max 0 at x = 0. |
| 1b | 6 | Abs extrema of a trig function on [0, 2π] | 2 sin x + x. cos x = −½; **RAA π/3 with a CAST diagram** gives 2π/3, 4π/3. Values 0, 3.83, 2.46, 2π: min 0 at 0, max 2π at 2π (≈ 6.28; the copy lost 0.5, probably for not rounding). |
| 2 | 4 | T/F | a) f'(c) = 0 ⇒ extremum: **False**, x³ at 0. b) Abs max at c ⇒ f'(c) = 0: **False**, an endpoint max (or a cusp). |
| 3 | 5 | Graph items | a) Sketch a function on [−3, 4] with a local max and a local min but **no absolute max** (open circle at the top end). b) Read abs max/min and local max/min from a piecewise graph with holes and down-arrows: abs max DNE (hole at the top), abs min DNE, local max 5 at x = −4, local min −2 at x = 1 (an isolated filled point). |
| 4 | 3 | State the Extreme Value Theorem | f continuous on [a, b] ⇒ it attains an abs max f(c) and an abs min f(d) for some c, d in [a, b]. |
| 5 | 6 | Exponential velocity on [0, 40], 1 dp | 20 + 10te^{−0.05t}. v' = 0.5e^{−0.05t}(20 − t), so t = 20; test the endpoints. **Correct: max ≈ 93.6 m/s at t = 20 s.** The marked copy has an algebra slip, (20 − 1) instead of (20 − t), so it claimed "no solution" and gave the endpoint 74.1 at t = 40; it still received 5/6. Our answer key must use 93.6. |
| 6 | 9 | Norman window, perimeter 10, max area | Let x be the rectangle height and r the radius. πr + 2x + 2r = 10, so x = (10 − 2r − πr)/2. Restriction r ∈ [0, 10/(2+π)]. A = πr²/2 + 2rx. A' = 10 − 4r − πr = 0, so r = 10/(π+4) ≈ 1.4. Test: A ≈ 7.0 there, against 0 and ≈ 5.9 at the ends. **2.8 m wide, 2.8 m tall overall.** |
| 7 | 10 | Poster with margins, fixed printed area, min total area | xy = 384, so A = (x+8)(384/x + 12) = 12x + 3072/x + 480. A' = 0 gives x = 16 (−16 inadmissible). **The domain is open, (0, ∞)**: test A(16) = 864 against sample values A(1), A(100). **24 cm × 36 cm.** |
| 8 | 11 | Power line: underwater cost 3× underground | Let k be the unit cost; c = √(x²+16) underwater, 8 − x on land. P = 3k√(x²+16) + k(8 − x). P' = 0 ⇒ 3x = √(x²+16) ⇒ x = √2. Domain [0, 8]: P(√2) ≈ 19.3k, P(0) = 20k, P(8) ≈ 26.8k. **Exact answer: 8 − √2 km from the station.** |

**Full-solution checklist printed before Q6–8 (the communication marks):**
- appropriate "let" statements
- a clearly labelled diagram
- necessary restrictions, as an interval
- the equation to be maximised or minimised
- critical value(s)
- test the necessary values: critical values plus endpoints, or sample points when the domain is open
- an appropriate sentence conclusion

**Differences from our main Unit 4 test** (/50, calculator, 3 full + 3 set-up-only problems):
- Here every word problem is solved fully; there are no set-up-only items.
- It adds EVT, T/F, graph-reading, trig and exponential closed-interval problems.
- The checklist is essentially identical.

---

## 4. Prerequisites assumed; topics beyond the Ontario curriculum

**Prerequisites (MHF4U / MCR3U / earlier):**
- exponent laws, including negative and rational exponents and radical ↔ power conversion
- factoring: decomposition, difference of squares, **sum of cubes**, GCF of binomial powers
- the quadratic formula and the discriminant (0/1/2 tangent points)
- rational-function features: VA, HA, intercepts and one-sided behaviour
- function notation and composition
- slope formula and standard form Ax + By + C = 0
- special triangles, exact trig values, CAST/RAA, radian measure
- log laws and solving exponential equations
- inverse functions: exchange variables, reflect in y = x
- similar triangles and the Pythagorean theorem
- sphere and cone volumes; perimeter and area of composite shapes

**In this U1-notes unit:**
- The **numbered limit laws and the proofs** of the constant-multiple, sum, product and quotient rules go beyond the MCV4U expectations, which only ask students to verify and apply the rules. The class still tests them (flagged "*test").
- The power rule is stated for n ∈ ℝ without proof.

**calc set 1 goes beyond MCV4U in several places:**
- lim sin x/x as an evaluation tool
- **tan, sec²** (MCV4U covers sin and cos only)
- h'' of a composition (#2)
- **inverse functions and (f⁻¹)'(a)**
- **inverse trig functions**: graphs, exact values, derivative proofs (#4)
- **L'Hôpital's rule**, including recognising non-indeterminate forms (#4)
- the general logₐ derivative proof, logarithmic differentiation of xˣ, and ln|u| (borderline; often taught in enriched classes)
- formally checking differentiability of piecewise functions via one-sided derivative limits
- the "MCV 4UW" header suggests an enriched or AP-style section

Treat these as **optional "beyond the course" extensions** on the site.

---

## 5. Skills a practice generator needs (for these materials)

Difficulty: 1 = routine, 5 = hardest seen. "Mirror" means reproduce the class layout exactly.

| ID | Skill | Diff. | Method to mirror |
|---|---|---|---|
| E1 | Limit of a rational where the denominator → 0 (DNE) | 2–3 | Evaluate the denominator's limit with the numbered laws → "Law #6 can't be used" → sketch or use one-sided limits (VA, HA) → "LHL ≠ RHL ∴ DNE" |
| E2 | Constant, power, constant-multiple and sum rules on polynomials | 1 | Write k(power-rule result) and "+0" for constants, then simplify |
| E3 | Power rule with radicals and reciprocals, positive-exponent answers | 2–3 | Rewrite as powers → differentiate → positive exponents. **Simplify (axⁿ)ᵐ first; expand (ax+b)² first** (no chain rule yet) |
| E4 | Prove the constant-multiple or sum rule from first principles | 3 | h-definition; factor k or regroup; cite Law #3 or #4 with "↓#n" |
| E5 | Points where the tangent has a given slope (0, 1 or 2 solutions) | 2–4 | f'(x) = m → standard quadratic → factor (decomposition) or quadratic formula/discriminant → f(x) values with common denominators → "∴ points …" |
| E6 | Product rule (incl. radicals) with a side-work box | 2–3 | Box listing f, f', g, g', (fg)' = f'g + g'f → expand and collect |
| E7 | Product rule proof (add/subtract f(x)g(x+h), Laws #4 and #5); also with new letters (m, n) | 4 | As in the notes; end with Q.E.D. |
| E8 | Tangent line at a point (product or quotient function) | 3 | Substitute x = a into the unexpanded derivative → f(a) → m = (y − y₁)/(x − x₁) → cross-multiply → standard form with integer coefficients and a "∴" sentence |
| E9 | Extended product rule (three factors) | 3 | f'gh + fg'h + fgh' |
| E10 | Abstract product or quotient with g(x), h(x) | 2–3 | Rename helper letters to avoid clashes; factor the common power (x³[…]) |
| E11 | Quotient rule, then simplify the numerator; leave or factor the denominator | 2–4 | (f'g − g'f)/g²; "factor if possible" (e.g. sum of cubes) |
| E12 | Quotient-rule proof via the product rule | 3 | hg = f → differentiate → isolate h' → substitute f/g → ÷g |
| E13 | Horizontal tangents of a rational function | 3–4 | Factor the common factor out of the numerator → numerator = 0 → evaluate f → point |
| E14 | Decompose y = f(g(x)) | 1–2 | Choose an easy outer f and inner g; verify f(g(x)) |
| E15 | Chain rule Part I, function-notation layout (**mandatory**) | 2–3 | f, f', g, g', **f'[g(x)] on its own line**, h' = f'[g(x)]·g'(x), simplify (set 1 deducts if f'[g(x)] is missing) |
| E16 | First principles for 1/√(x − a) or 1/√x | 4 | Common denominator → conjugate → cancel h |
| E17 | Differentiability from a graph, or of a piecewise function at the join | 3–4 | Name the hole, jump, cusp, endpoint or vertical tangent; for piecewise: continuity (LHL = RHL = f(a)), then compare one-sided f' limits |
| E18 | Sketch f' from the graph of f (incl. a vertical tangent → VA in f') | 3–4 | Zeros at turning points, signs from increasing/decreasing, VA where f has a vertical tangent |
| E19 | T/F with a counterexample (derivatives, extrema, limits) | 3 | State True/False, justify or give a specific counterexample (x³, an endpoint max, a non-indeterminate limit) |
| E20 | Leibniz chain steps (implicit differentiation, nested trig) | 3–5 | Write d(outer)/d(inner)·d(inner)/dx for every link; collect dy/dx terms and factor |
| E21 | Implicit second derivative with back-substitution | 4–5 | Write y' as a product with y⁻¹, chain on y⁻¹, substitute y', then substitute the original relation |
| E22 | Motion: rest, direction, **total distance**, speeding up or slowing down | 2–4 | v = s', a = v'; split at rest times inside the domain; sum the \|Δs\|; compare the signs of v and a |
| E23 | Related rates (sphere using V = rate·t; cone with similar triangles; two movers with signed coordinates; shadow) | 3–5 | Find/Given (units) → equation → differentiate with the Leibniz chain → extra calculations → exact answer → sentence using "increasing/decreasing" |
| E24 | Closed-interval absolute extrema (rational, trig with CAST, exponential) | 3–4 | f' = 0 → reject inadmissible values → table of f at the critical values and endpoints → state abs max/min and where |
| E25 | Optimization word problem (full solution) | 4–5 | Let statements, diagram, restriction interval, objective in one variable, critical value, test the values (sample points if the domain is open), conclusion |
| E26 (opt.) | Special trig limit, tan/sec², inverse functions, inverse trig, L'Hôpital, logₐ proof, xˣ | 3–5 | Only as "beyond MCV4U" extensions, using the set-1 methods above |

**Answer-key cautions:**
- Set-1 #5 Q5: the correct answer is **93.6 m/s at t = 20 s**, not the marked copy's 74.1.
- Set-1 #3 Q1: the correct answer is **2/(1+2x)³**.
- Set-1 #4 Q8a: the limit is **1**.
- U1 notes Day 7a: the inner functions are 3x³ − 7 and 2x³ + …; the handwriting slipped.
