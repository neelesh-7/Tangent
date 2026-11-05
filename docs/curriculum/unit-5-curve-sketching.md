# Unit 5: Curve Sketching (MCV4U)

Source: Drive folder "5. Curve Sketching" (id `1XKDVgB3r28K3_4GXjEDtYysqg1C6H_ea`).
These materials belong to other people and were shared with the user. Everything below is paraphrased. Do **not** reuse the exact functions from the test on the site. Generate new ones that follow the same patterns.

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Curve_Sketching_Notes.pdf | 1rVWD4HQbnucqp8XqxW8xejbTZGk4I0yP | 20 | Text extraction was mostly garbage (faint handwriting), so I downloaded the file and viewed **all 20 pages** as images. Every handwritten region was re-rendered at 230–450 dpi with background normalisation and read line by line. |
| Curve_Sketching_Test.pdf | 1W2PMFExWt13s6UYfXPqXwCRAv7VIJqdO | 4 | Same process: downloaded and viewed **all 4 pages** as images, plus enhanced crops of every answer region and the printed f''(x) graph. |

The folder contains only these two files (confirmed by listing it).
Local copies are in `docs/curriculum/raw/unit-5/` (PDFs, `*_pNN.png` page renders, and `enh/` enhanced crops).

The notes are a printed fill-in-the-blank handout ("MCV 4UI", headed "Unit 5 Day 1" through "Day 5") completed in a student's handwriting. The test is one student's **completed and marked** copy (48.5/50). The student's answers show what earns full marks. Their name is not recorded here.

**I checked every computation in the notes and the test.** The notes contain several slips (listed in §2.6). Our videos and generators should teach the corrected version.

---

## 2. Lesson sequence (as the notes present it)

The unit runs over 5 days, with 9 handout headings.

| Day | Notes heading(s) | Pages |
|---|---|---|
| 1 | Increasing & Decreasing Functions → First Derivative Test for Local Extrema (Max/Min) → "Finding the Critical Number for the First Derivative Test" + Examples 1a–d | 1–6 |
| 2 | Concavity and Points of Inflection + Examples 1a–b → Second Derivative Test for Local Extrema (Max/Min) + Example (x⁴) + Examples 2a–b | 7–12 |
| 3 | Sketching Polynomial Functions + Examples 1, 1b | 13–14 |
| 4 | Holes and Asymptotes ("Recall from Advanced Functions") → Sketching Rational Functions + Examples 1–4 | 15–18 |
| 5 | Sketching More Rational Functions + Examples 1–2 | 19–20 |

**Notation throughout:** f(x), f'(x), f''(x), and y', y'' in one example. No Leibniz dy/dx and no limits appear anywhere in the unit. Every function and derivative line carries a domain tag: "; x ∈ ℝ" or "; x ≠ 2" / "x ≠ ±1". Conclusions start with "∴". Approximate values use "≐" and are rounded to 2 decimal places. Signs are written "+ve" / "−ve".

---

### Lesson 1 (Day 1): Increasing & Decreasing Functions

**Goal:** connect the sign of the slope of the tangent to whether a function rises or falls.

**Definitions (fill-ins):**
- A function is **increasing** on an interval if its graph rises from left to right. So the tangent line has a positive slope: y' > 0.
- A function is **decreasing** on an interval if its graph falls from left to right. So the tangent has a negative slope: y' < 0.

### Lesson 2 (Day 1): First Derivative Test for Local Extrema (Max/Min)

**Goal:** find critical numbers, then use sign changes of f' to classify them.

**Rules:**
- A local max/min occurs at x = c if f'(c) = 0 (annotated "horizontal tangent") or f'(c) does not exist (annotated "cusp").
- **Note:** a critical point is not necessarily a local max/min.
- ① If f'(x) changes from **positive to negative** at c, then f has a **local maximum** at c.
- ② If f'(x) changes from **negative to positive** at c, then f has a **local minimum** at c.
- ③ If f'(x) does **not change sign** at c, then f has no max or min at c.

**"Finding the critical number for the first derivative test".** A critical number occurs if:
1. a value of x is excluded from the domain of f(x) (annotated "asymptote / hole");
2. a value of x is excluded from the domain of f'(x) (annotated "cusp");
3. f'(x) = 0 (annotated "horizontal tangent").

> **Different from the textbook definition.** Most textbooks require a critical number to lie *in the domain of f*. These notes also count x-values where f has an asymptote or hole. In practice those values get marked on the sign line as partitions, and the work then shows they are not extrema (see Example 1d, and the rational sketches where VAs appear on the f' line). We should mirror this: always put VA and hole x-values on the sign chart, labelled "VA" or "undef", and never call them extrema.

**Method as laid out in Example 1a:**
1. Write f(x) and its domain.
2. Differentiate (product rule in 1a), expand, and simplify.
3. Set 0 = f'(x), factor, and solve for each factor.
4. "i) test critical numbers: a) plot on number line, b) test derivative between critical numbers." Pick a test value on each side of each critical number, e.g. "for x = 1 choose x < 1 and 1 < x < 11/3".
5. Stack f'(left), f'(c) = 0, f'(right) in a brace, and next to the brace write "for x = c, f' changes from +ve to −ve ∴ f has a local maximum at x = c".
6. Evaluate f at each extremum (to 2 decimals).
7. Write a concluding statement and the intervals: "increasing intervals: x ∈ (…) ∪ (…)", "decreasing intervals: x ∈ (…)".

**Example 1 (prompt paraphrased):** find the critical numbers, classify them with the first derivative test, give the max/min values to 2 decimals, and state the intervals of increase/decrease.

- **1a.** f(x) = (x − 1)²(x − 5), x ∈ ℝ.
  - Product rule: f'(x) = 2(x − 1)(x − 5) + (x − 1)². Expanding gives 2x² − 12x + 10 + x² − 2x + 1 = **3x² − 14x + 11**.
  - 0 = (3x − 11)(x − 1), so x = 11/3 or x = 1.
  - Number line marked "local max" at 1 and "local min" at 11/3.
  - Test values: f'(0) = 11, f'(1) = 0, f'(2) = −5 → + to −, so **local max at x = 1**. Then f'(2) = −5, f'(11/3) = 0, f'(4) = 3 → − to +, so **local min at x = 11/3**.
  - f(1) = 0 and f(11/3) ≐ −9.48 (exactly −256/27).
  - ∴ local max of 0 at x = 1 and local min of −9.48 at x = 11/3. Increasing x ∈ (−∞, 1) ∪ (11/3, +∞). Decreasing x ∈ (1, 11/3).
- **1b.** f(x) = 3x⁴ − 3x³, x ∈ ℝ.
  - f'(x) = 12x³ − 9x² = 3x²(4x − 3), so x = 0 and x = 3/4.
  - Number line with arrows ↘ ↘ ↗.
  - f'(−1) = −21, f'(0) = 0, f'(½) = −3/4 → "f does not attain a local extrema (no local max)".
  - f'(½) = −3/4, f'(¾) = 0, f'(1) = 3 → local minimum at x = 3/4. f(3/4) ≐ −0.32 (exactly −81/256).
  - ∴ local min of about −0.32 at x = 3/4, no local max. Increasing x ∈ (3/4, +∞). **Decreasing x ∈ (−∞, 0) ∪ (0, 3/4)**. The interval is split at 0 even though f' doesn't change sign there; this is the house convention.
- **1c.** f(x) = x^(1/3), x ∈ ℝ.
  - f'(x) = (1/3)x^(−2/3), which the notes rewrite as 1/(3∛x²), x ≠ 0.
  - f'(0) does not exist ∴ x = 0 is a critical number. Setting 0 = 1/(3x^(2/3)) has no solution.
  - f'(−1) = 1/3, f'(0) undefined, f'(1) = 1/3 → f does not attain local extrema.
  - ∴ no local extrema. Increasing x ∈ (−∞, 0) ∪ (0, +∞). No decreasing intervals.
- **1d.** f(x) = x²(1 − 2/x), x ≠ 0.
  - Side note: this "can be expressed as" x² − 2x, with a **hole at x = 0** (factor cancelled). f(0) does not exist ∴ x = 0 is a critical number.
  - Product rule: f'(x) = 2x(1 − 2/x) + x²(2/x²) = 2x − 4 + 2 = **2x − 2**. 0 = 2x − 2 gives x = 1.
  - f'(−1) = −4, f'(0) does not exist, f'(½) = −1 → no extremum at 0.
  - f'(½) = −1, f'(1) = 0, f'(2) = 2 → local min at x = 1. f(1) = −1.
  - ∴ no local max; local min of −1 at x = 1. Increasing x ∈ (1, +∞). Decreasing x ∈ (−∞, 0) ∪ (0, 1).

### Lesson 3 (Day 2): Concavity and Points of Inflection

**Definitions:**
- **Concave up:** the graph lies above all of its tangents (the tangents are drawn below the graph). The diagram shows tangent slopes going −n → 0 → +n, annotated "slope increases".
- **Concave down:** the graph lies below all of its tangents. Slopes go +n → 0 → −n, annotated "slope decreasing".
- **Recall:** f'(x) > 0 means f is increasing; f'(x) < 0 means f is decreasing.
- **So:** if f''(x) > 0, then f'(x) is increasing and **f is concave up**. If f''(x) < 0, then f'(x) is decreasing and **f is concave down**.
- **Point of inflection (POI):** a point on the curve where the concavity changes (illustrated with a wave-shaped graph).
- A POI occurs at x = c if f''(c) = 0 or f''(c) does not exist. **Note:** not every such value is a POI.

**Method, "Locating Points of Inflection":**
1. Find f''(x) and state where it is undefined.
2. Let f''(x) = 0 and solve.
3. If f''(x) changes sign at x = c, then f has a POI at c.
4. Evaluate f(c) to get the coordinates. Later lessons lay this out as a number line with "up"/"down" above and +/− below.

**Example 1 (prompt paraphrased):** find the intervals of concavity and any POIs.
- **1a.** f(x) = ¼x⁴ − 2x³, x ∈ ℝ.
  - f'(x) = x³ − 6x², f''(x) = 3x² − 12x = 3x(x − 4), so x = 0, 4.
  - f''(−1) = +, f''(0) = 0, f''(1) = − (brace labelled "concave up"). f''(1) = −, f''(4) = 0, f''(5) = + (brace labelled "concave down"). Both are sign changes.
  - f(0) = 0, f(4) = −64.
  - ∴ POIs (0, 0) and (4, −64). Concave up x ∈ (−∞, 0) ∪ (4, +∞). Concave down x ∈ (0, 4).
- **1b.** f(x) = 5 + 3x − x⁴.
  - f'(x) = 3 − 4x³, f''(x) = −12x². 0 = −12x² gives x = 0.
  - f''(−1) = −, f''(0) = 0, f''(1) = − → no sign change.
  - ∴ **no POIs**. Concave up: none. Concave down x ∈ (−∞, 0) ∪ (0, +∞), again split at 0.

### Lesson 4 (Day 2): Second Derivative Test for Local Extrema (Max/Min)

"There is another way to determine local maximums and minimums."
1. Find the critical numbers where f'(c) = 0.
2. If f''(c) > 0, f has a **local minimum** at c (since it is concave up). If f''(c) < 0, f has a **local maximum** at c (since it is concave down).
- **Note:** the test **does not apply** when f''(c) = 0 or when f''(c) does not exist.

**Worked examples:**
- **Example.** f(x) = x⁴: f'(x) = 4x³ = 0 gives x = 0. f''(x) = 12x² and f''(0) = 0. The notes then conclude "∴ no local extrema for x = 0". **That conclusion is wrong** (see §2.6).
- **2a.** y = x² − 2x⁴, x ∈ ℝ.
  - y' = 2x − 8x³ and y'' = 2 − 24x². Setting y' = 0: 0 = 2x(1 − 4x²), so x = 0 or x = ±½.
  - For x = −½: y'' = 2 − 24(¼) = 2 − 6 = −4. For x = 0: y'' = 2. For x = ½: y'' = −4.
  - ∵ y'' > 0 at x = 0 ∴ local min there, with y = 0. ∵ y'' < 0 at x = ±½ (the notes mistakenly write ">0") ∴ local max there, with y = ¼ − 2(1/16) = 1/8.
  - ∴ local max of 1/8 at x = ±½ and local min of 0 at x = 0.
- **2b.** f(x) = ¼x⁴ − 2x³.
  - f'(x) = x³ − 6x² = x²(x − 6), so x = 0 or 6. f''(x) = 3x² − 12x.
  - f''(0) = 0, so the test fails. The notes **fall back to the first derivative test**: f'(−1) = −7, f'(0) = 0, f'(1) = −5 → no sign change ∴ no local extremum at x = 0.
  - f''(6) = 36 > 0 ∴ local min. f(6) = −108.
  - ∴ local minimum of −108 at x = 6.

Test Q3 says "Marks will **not** be awarded for use of another method" for the second derivative test. Generators need a mode that requires this test specifically.

### Lesson 5 (Day 3): Sketching Polynomial Functions

**Task statement (paraphrased):** find the x- and y-intercepts, local max/min points, intervals of increase/decrease, POIs, and intervals of concavity. Sketch the graph, label every key point, and give y-values to 2 decimals where needed.

**Checklist in the order the notes do it:**
1. **x-intercepts:** let f(x) = 0 and factor, either with a common factor or with the factor theorem (test f(−1) etc.) plus **polynomial long division**. Note multiplicities ("triple root", "double root").
2. **y-intercept:** f(0).
3. **f'(x):** set it to 0 and factor. Draw a **number line** with +/− signs and ↗/↘ arrows, then label local min/max. Evaluate f at each one.
4. Conclusion: "local min at (…), no local max", plus the increasing and decreasing intervals.
5. **f''(x):** set it to 0. Draw a number line with "up"/"down" and +/−. Get POIs by evaluating f there. State the concave up/down intervals.
6. **Sketch:** show end behaviour arrows, and label intercepts, "local min"/"local max", POI coordinates, and concavity ("up"/"down") on the curve.

**Examples:**
- **1.** f(x) = ½x⁴ − 4x³, x ∈ ℝ.
  - 0 = ½x³(x − 8), so x = 0 ("triple root") and x = 8. f(0) = 0.
  - The notes write the intercepts as "x-ints: x ∈ (0, 8)" and "y-ints: y ∈ (0)". This is sloppy notation for x = 0, 8; **use points instead**.
  - f'(x) = 2x³ − 12x² = 2x²(x − 6). Number line: − | − | + with ↘ ↘ ↗ → local min at x = 6. f(6) = −216.
  - ∴ local min at (6, −216), no local max. Increasing x ∈ (6, +∞). Decreasing x ∈ (−∞, 0) ∪ (0, 6).
  - f''(x) = 6x² − 24x = 6x(x − 4). Number line: up + | down − | up + → x = 0 and x = 4 are POIs. f(4) = −128.
  - ∴ POIs (0, 0) and (4, −128). Concave up x ∈ (−∞, 0) ∪ (4, +∞). Concave down x ∈ (0, 4).
  - The sketch shows (0, 0) with a flat inflection, (4, −128), the local min, and (8, 0).
- **1b.** f(x) = −x³ + x² + 5x + 3.
  - f(−1) = 0 ∴ (x + 1) is a factor. Long division gives −x² + 2x + 3, so f(x) = −(x + 1)(x² − 2x − 3) = −(x + 1)²(x − 3).
  - x = −1 (double root) and x = 3, so the x-intercepts are (−1, 0) and (3, 0). The y-intercept is (0, 3).
  - f'(x) = −3x² + 2x + 5 = −(3x² − 2x − 5) = −(x + 1)(3x − 5), so x = −1 or 5/3. Number line: −ve | +ve | −ve with ↘ ↗ ↘.
  - f(−1) = 0 and f(5/3) ≐ 9.48 (exactly 256/27). ∴ local max at (5/3, 9.48) and local min at **(−1, 0)**; the notes miswrite this as (1, 0).
  - Increasing x ∈ (−1, 5/3). Decreasing x ∈ (−∞, −1) ∪ (5/3, +∞).
  - f''(x) = −6x + 2 = 0 gives x = 1/3. Number line: up (test 0) | down (test 1). f(1/3) ≐ 4.74 (exactly 128/27).
  - ∴ POI (1/3, 4.74). Concave up x ∈ (−∞, 1/3). Concave down x ∈ (1/3, +∞).

### Lesson 6 (Day 4): Holes and Asymptotes ("Recall from Advanced Functions")

For y = f(x)/g(x):
- There is a **vertical asymptote** for each x where g(x) = 0, *except* when a denominator factor **completely** cancels with a numerator factor. That produces a **hole** instead.
- If the degree of the numerator is **less than** the degree of the denominator, the **HA is y = 0**. Example: y = 1/x.
- If the degrees are **equal**, the HA is the **ratio of leading coefficients**, written y = m/a for (mx + h)/(ax + b). Example: (2x + 3)/(4x + 5) has HA y = 2/4 = 1/2.
- If the degree of the numerator is **one more** than the degree of the denominator, there is a **linear oblique asymptote (LOA)**. Its equation is **y = the quotient** of numerator ÷ denominator by long division (the remainder is dropped). Example: (x² + 1)/x.
- If the degree of the numerator is **more than one higher**, there is **no horizontal or linear oblique asymptote**.

The notes never use limits at infinity. Asymptotes come entirely from these degree rules plus long division. The course says "LOA", not "slant asymptote".

### Lesson 7 (Day 4): Sketching Rational Functions

"Let's use calculus techniques to sketch rational functions." **f'(x) and f''(x) are GIVEN in every rational example, in both the notes and the test.** Students never derive rational second derivatives in this unit.

**Rational checklist, in the order the notes lay it out (three columns: f, f', f''):**
1. f(x) with its domain restriction (x ≠ …).
2. Factor and simplify. Any cancelled factor gives a **hole**: substitute into the *simplified* f for its y-coordinate.
3. VA(s), HA, and LOA. Write "none" or "no holes, no LOA" for anything that doesn't exist.
4. x-intercept(s): let f(x) = 0. y-intercept: f(0).
5. "Does f(x) cross the HA/LOA?" Set f(x) equal to the asymptote and solve. A solution gives the crossing point; "no solution" means it doesn't cross.
6. Set f'(x) = 0. The f' number line includes the VA x-values (labelled "VA" or "undef"). Give local extrema with coordinates, then the increasing/decreasing intervals.
7. Set f''(x) = 0. Draw the f'' number line with up/down and the VAs marked. Get POIs and concavity intervals. **A concavity change across a VA is not a POI**: the notes write "x = 2 is an asymptote ∴ no POIs".
8. Sketch: dashed asymptotes labelled with their equations (x = 2, y = 2/3), and every point labelled with coordinates.

**Examples:**
- **1.** f(x) = (2x − 2)/(3x − 6), given f'(x) = −6/(3x − 6)² and f''(x) = 36/(3x − 6)³. I verified both.
  - VA x = 2. HA y = 2/3. No holes, no LOA.
  - 2x − 2 = 0 gives x-intercept (1, 0). f(0) = −2/−6 = 1/3 gives y-intercept (0, 1/3).
  - f' = 0 has no solution. Sign line: −ve on both sides of 2 (tests at 1 and 3). ∴ no local extrema. Increasing: none. Decreasing x ∈ (−∞, 2) ∪ (2, +∞).
  - f'' = 0 has no solution. f'' is down (−) left of 2 and up (+) right of 2. "x = 2 is an asymptote ∴ no POIs." Concave up (2, +∞), concave down (−∞, 2).
- **2.** f(x) = 1/(1 − x²), given f' = 2x/(1 − x²)² and f'' = (6x² + 2)/(1 − x²)³. I verified both.
  - VAs x = −1 and x = 1. HA y = 0. No holes, no LOA.
  - f(x) = 0 has no solution ∴ no x-intercept. y-intercept (0, 1).
  - f' = 0 gives x = 0. "Critical values are −1, 0, 1." Signs: − | − | + | + (tests −2, −½, ½, 2).
  - ∴ local minimum at (0, 1). Increasing x ∈ (0, 1) ∪ (1, +∞). Decreasing x ∈ (−∞, −1) ∪ (−1, 0).
  - f'' = 0 means x² = −1/3, which has no real solution. f'' is down | up | down (− + −) across −1 and 1.
  - ∴ no POIs. Concave up (−1, 1). Concave down (−∞, −1) ∪ (1, +∞).
- **3a.** Does (x + 3)(x − 6)/((x + 2)(x − 3)) cross its HA?
  - HA y = 1. Setting f(x) = 1: x² − x − 6 = x² − 3x − 18, so 2x = −12 and x = −6.
  - ∴ it crosses the HA at (−6, 1).
- **3b.** Does 3(x + 2)(x − 2)/(x² + 4) cross its HA?
  - HA y = 3. Setting f(x) = 3: 3x² + 12 = 3x² − 12, which has no solution.
  - ∴ it does not cross.
- **4.** Does (−2x² − 5x + 12)/(x + 2) cross its LOA?
  - Long division gives quotient −2x − 1 with remainder 14, so the LOA is y = −2x − 1.
  - Setting f(x) = −2x − 1: (−2x − 1)(x + 2) = −2x² − 5x − 2, which would have to equal −2x² − 5x + 12. That means −2 = 12, so there is no solution.
  - ∴ it does not cross the LOA.

### Lesson 8 (Day 5): Sketching More Rational Functions

- **1.** f(x) = (x³ − x² + x − 1)/(x² − 1), given f' = (x² + 2x − 1)/(x + 1)² and f'' = 4/(x + 1)³. I verified both against the simplified form.
  - Let h(x) be the numerator. h(1) = 0 ∴ (x − 1) is a factor, and long division gives h(x) = (x − 1)(x² + 1). Cancelling gives f(x) = (x² + 1)/(x + 1) for x ≠ ±1.
  - Hole: f(1) = 2/2 = 1 → **hole (1, 1)**. VA x = −1. HA none. No x-intercept. y-intercept (0, 1).
  - LOA: the correct answer is **y = x − 1**, since (x² + 1)/(x + 1) = x − 1 + 2/(x + 1). The notes' long division is botched and writes "LOA: y = 2x − 1", but their own crossing check uses x − 1 (see §2.6).
  - f' = 0 → x² + 2x − 1 = 0 → quadratic formula: x = (−2 ± √8)/2 = (−2 ± 2√2)/2 = −1 ± √2.
  - f' sign line: + | − | − | + | + across −1 − √2, −1 (undef), −1 + √2, and 1 (undef, the hole).
  - f(−1 − √2) ≐ −4.83 and f(−1 + √2) ≐ 0.83. ∴ local max (−1 − √2, −4.83) and local min (−1 + √2, 0.83).
  - Increasing x ∈ (−∞, −1 − √2) ∪ (−1 + √2, 1) ∪ (1, +∞). Decreasing should be (−1 − √2, −1) ∪ (−1, −1 + √2); the notes write "1" where "−1" belongs.
  - f'' = 0 has no solution. f'' is down | up | up across −1 and 1 (the hole is still marked). ∴ no POI. Concave up x ∈ (−1, 1) ∪ (1, +∞). Concave down (−∞, −1).
  - Does f cross the LOA? Setting x − 1 = (x² + 1)/(x + 1) gives x² − 1 = x² + 1, which has no solution ∴ no.
  - Sketch: VA x = −1 dashed, LOA dashed, open circle at the hole, both extrema labelled.
- **2.** f(x) = (6x² − 2)/x³, given f' = (−6x² + 6)/x⁴ and f'' = (12x² − 24)/x⁵. I verified both.
  - x-intercepts: 0 = 2(3x² − 1)/x³, so x = ±√(1/3), i.e. (±1/√3, 0). f(0) is undefined.
  - VA x = 0, HA y = 0, no holes, no LOA, no y-intercept.
  - "Does f cross the HA?" Setting f = 0 gives x = ±1/√3 → "Yes, the HA is crossed at the x-intercepts."
  - f' = 0 → x = ±1. Signs: − | + | + | − across −1, 0 (VA), 1. f(−1) = −4 and f(1) = 4.
  - ∴ local max (1, 4) and local min (−1, −4). Increasing x ∈ (−1, 0) ∪ (0, 1). Decreasing x ∈ (−∞, −1) ∪ (1, +∞).
  - f'' = 0 → 12x² = 24 → x = ±√2. Concavity: down | up | down | up across −√2, 0, √2. f(±√2) ≐ ±3.5 (exactly ±3.54).
  - ∴ POIs (−√2, −3.5) and (√2, 3.5). Concave up x ∈ (−√2, 0) ∪ (√2, +∞). Concave down x ∈ (−∞, −√2) ∪ (0, √2).

### 2.6 Errors in the notes (do not copy into videos or answer keys)

1. **x⁴ example (Day 2):** the notes conclude "no local extrema at x = 0" because f''(0) = 0. **Wrong.** x⁴ has a local (and absolute) minimum at 0. The correct lesson is that the second derivative test is **inconclusive** when f''(c) = 0, so you fall back to the first derivative test (f' goes − to +, so local min). Example 2b of the same lesson does this correctly. The teacher's video should stress the word "inconclusive".
2. **Day 2 Example 2a:** writes "y'' > 0 for x = ±½" when it is −4 < 0. The final answer (local max of 1/8) is right.
3. **Day 3 Example 1b:** "local min at (1, 0)" should be **(−1, 0)**.
4. **Day 5 Example 1:** the LOA is stated (and labelled on the sketch) as y = 2x − 1, and the long division is mangled. The correct LOA is **y = x − 1**, which is what the crossing check uses. The decreasing interval also has "1" where it should say "−1".
5. **Day 3 Example 1:** intercepts written as "x ∈ (0, 8)" and "y ∈ (0)". Use points instead: (0, 0) and (8, 0).
6. The first derivative test statement says an extremum "occurs" when f'(c) = 0 or DNE. It means "can occur", and the note right after it says so.

---

## 3. Test analysis: "Unit 5 Test – Curve Sketching" (4 pages, 50 marks)

**Header instructions (paraphrased):** answer every question in the space provided. Solutions must show *good mathematical form*, and work must be shown for full marks. **Calculators permitted.** No time limit is stated. **There is no formula sheet.** The achievement-chart categories (K/U, APP, TIPS, COM) are **not labelled** anywhere. Marks appear in brackets in the margin.

The phrase "**Indicate signs on the number line, as demonstrated in class**" appears in bold on Q1, Q7 and Q8. The sign chart is a graded requirement.

| Q | Marks | Type | What's asked (paraphrased) and the expected method |
|---|---|---|---|
| 1a | 6 | First derivative test, polynomial | A quintic f(x) = −x⁵ + 5x⁴ − 5x³. Find the coordinates of local extrema and label each max or min, with signs on the number line. Method: f' = −5x⁴ + 20x³ − 15x² = −5x²(x − 1)(x − 3). Sign line: −ve | −ve | +ve | −ve with arrows; "local min" under 1 and "local max" under 3; nothing at 0 (repeated root, no sign change). f(1) = −1 and f(3) = 27 → local min (1, −1), local max (3, 27). |
| 1b | 2 | Intervals | State the decreasing intervals: (−∞, 0) ∪ (0, 1) ∪ (3, +∞). Full marks were given with the split at 0. |
| 2 | 2 (≈1 each) | Thinking/conceptual | Two students argue about whether a polynomial on an unrestricted domain must, or must never, have an absolute max/min. (a) Sketch one supporting the "has one" claim; (b) sketch one supporting the "has none" claim. Full-mark answer: y = x² on (−∞, +∞) has an absolute min at x = 0, and y = x³ has no absolute extrema. Each sketch carries a one-line justification. |
| 3 | 5 | Second derivative test (**other methods score 0**) | Find the local min of a quartic f(x) = x⁴ + 4x³ + 5. Method: f' = 4x²(x + 3), so x = 0 or −3. f'' = 12x² + 24x. f''(0) = 0 (just noted), and f''(−3) = 36 > 0 ∴ local min at x = −3. f(−3) = −22 → (−3, −22). |
| 4 | 6 | Asymptotes and holes | A cubic over a quadratic, (2x − 5)(x + 3)(x − 1)/(x² − 5x + 4), where one denominator factor cancels. Find every VA/HA/LOA, say which don't exist, and give hole coordinates or say "no hole". Method: the numerator degree beats the denominator degree by one ∴ no HA, LOA exists. Factor the denominator as (x − 1)(x − 4) and cancel, giving (2x − 5)(x + 3)/(x − 4) for x ≠ 1, 4. VA x = 4. Hole: substitute x = 1 into the simplified form → (1, 4). LOA: expand to 2x² + x − 15, divide by (x − 4) → quotient 2x + 9, remainder 21 → y = 2x + 9. The answer is **boxed** as a 4-line summary. |
| 5 | 3 (1 per function) | Classification (multi-select) | Three rational functions; circle every asymptote type (VA / HA / LOA / "No asymptotes"). (i) Cubic over cubic, all factored: VA + HA. (ii) A quadratic over (x + 8) whose numerator factors as 2(x + 8)(x + 9): **trap**, it is a line with a hole, so the answer is **"No asymptotes"**. The student circled VA + LOA, lost the mark, and the marker wrote "factor". (iii) 4(x + 2)⁴ over a cubic: VA + LOA. |
| 6 | 2 | Graph reading | A graph of **f''(x)** is given: a downward parabola with zeros at x = −3 and x = 1. Asked: where is f concave down? Explain. Method: state the rule (f'' > 0 → concave up, f'' < 0 → concave down), read where the graph is below the axis, then write x ∈ (−∞, −3) ∪ (1, +∞). The student got 1.5/2; the marker circled an unclear "−3". |
| 7 | 12 | Full polynomial sketch | A cubic, −4x³ + 18x² + 3. The **x-intercept (≐ 4.54) and y-intercept (3) are given** because the cubic doesn't factor nicely. Find extrema, increasing/decreasing intervals, POI and concavity, with sign lines, and sketch on a supplied grid. Method: f' = −12x(x − 3) → local min (0, 3) and local max (3, 57). f'' = −12(2x − 3) → POI (3/2, 30). Concave up (−∞, 3/2), down (3/2, ∞). Increasing (0, 3); decreasing (−∞, 0) ∪ (3, ∞). The sketch labels "local min + y-int (0, 3)", "local max (3, 57)", "POI (3/2, 30)", "x-int (4.54, 0)" and the function's equation. |
| 8 | 12 | Full rational sketch, **f' and f'' given** | x/((x + 2)(x − 2)), given f' = (−x² − 4)/((x + 2)²(x − 2)²) and f'' = (2x³ + 24x)/((x + 2)³(x − 2)³). Method: intercepts (0, 0). **Boxed** VA x = −2, x = 2; HA y = 0; holes none; LOA none. "Is the HA crossed?" Setting f = 0 gives x = 0 → yes, at (0, 0). f' = 0 → x² = −4, no real solution; sign line − | − | − with VAs marked ∴ no local extrema, increasing none, decreasing (−∞, −2) ∪ (−2, 2) ∪ (2, ∞). f'' = 0 → 2x(x² + 12) = 0 → x = 0 only. Line: down | up | down | up across −2 (VA), 0 (POI), 2 (VA) → POI (0, 0). Concave up (−2, 0) ∪ (2, ∞), down (−∞, −2) ∪ (0, 2). The sketch has dashed, labelled asymptotes and point labels. |

**Mark totals:** page 1 = 10, page 2 = 14, page 3 = 14, page 4 = 12, for 50 overall. The weight is concentrated in the two 12-mark full sketches (48% of the test) plus the 6-mark first derivative test question.

**What earns communication / "good mathematical form" marks** (inferred from the full-mark answers and the deductions):
- Domain tags on f, f', f'' (x ∈ ℝ, x ≠ −2, 2).
- An explicit "let f'(x) = 0" or "let f''(x) = 0" line, factored forms, and each factor solved separately.
- The sign line itself: +ve/−ve, arrows, "local min/max", "VA", "POI" labels.
- Coordinates as ordered pairs, plus a "∴" concluding sentence.
- A boxed summary of asymptotes and holes, with "none" stated explicitly for anything that doesn't exist.
- Sketches with dashed asymptotes labelled by equation, every key point labelled with coordinates and its role, and end-behaviour arrows.
- A stated rule before reading a graph (Q6).
- Deductions came from not factoring before classifying asymptotes (Q5) and an illegible value (Q6).
- **Caution:** the student wrote one interval backwards, (+∞, 0) ∪ (3, −∞), and still got full marks. Our answer checker should be strict and use the correct form.

### Conventions to mirror exactly

- **Sign chart:** a horizontal line with each critical value marked as a tick. Critical values include f' or f'' = 0, f' undefined, **VAs and holes**.
  - Above each region: an arrow ↗ or ↘ for f', or "up"/"down" for f''.
  - Below each region: the sign, "+ve" or "−ve".
  - Under each tick: "local max", "local min", "VA", "undef", or "POI".
  - Day 1 uses an earlier layout: a brace of test values f'(a), f'(c), f'(b) plus a sentence. Both layouts appear in class; the test expects the number line.
- **Intervals:** "increasing: x ∈ (a, b) ∪ (c, +∞)". Always open intervals, "+∞" with a plus sign.
  - Split at **every** critical value, VA and hole, even when the sign does not change: (−∞, 0) ∪ (0, 3/4).
  - Write "none" when an interval set is empty.
  - Concavity uses the same format: "concave up: x ∈ …", "concave down: x ∈ …".
- **Asymptotes:** "VA: x = 2", "HA: y = 2/3", "LOA: y = 2x + 9", "Hole: (1, 4)", or "none" for each. HA comes from degree comparison or the leading-coefficient ratio, LOA from the long-division quotient, and the hole's y from the simplified function.
- **Crossing an asymptote:** set f(x) equal to the HA or LOA and solve. "No solution" means it does not cross.
- **Rounding:** 2 decimals with ≐.

### Full curve-sketching checklist (union of the notes and the test)

1. Domain (exclusions).
2. Simplify and find holes (with coordinates).
3. Asymptotes: VA, HA, LOA. State "none" where one doesn't exist.
4. Intercepts: x (factor theorem or long division for polynomials; may be given if messy) and y.
5. Does the curve cross the HA/LOA?
6. f'(x): critical values → sign line → local max/min coordinates → increasing/decreasing intervals.
7. f''(x): candidates → sign line → POIs (never at a VA or hole) → concavity intervals.
8. Sketch on a grid: dashed labelled asymptotes, labelled points, open circles for holes, end behaviour, and the function's label.

---

## 4. Prerequisites and scope

**Assumed from earlier units (Units 1–4):**
- Power rule on integer and rational exponents (x^(1/3), x^(−2/3)).
- **Product rule** (used in Day 1a and 1d).
- Chain rule (derivative of (x − 1)² treated as 2(x − 1)).
- Second derivatives.
- Quotient rule: implied by the given rational derivatives, but never required on the test.
- Absolute extrema (test Q2). This assumes the earlier "extreme values" lesson.

**Assumed from Advanced Functions (MHF4U):**
- Factoring: common factors, trinomials, difference of squares.
- **Factor theorem plus polynomial long division** to factor cubics.
- Multiplicity of roots (double/triple).
- Quadratic formula and simplifying radicals (√8 = 2√2).
- Rational-function VA/HA/hole rules and **long division for the LOA**.
- Interval notation.

**Videos we have:** first principles, power rule, quotient rule. **We also need** product rule and chain rule videos before this unit, or a quick recap. The notes use both without comment.

**Possibly beyond the Ontario expectations (flag for the owner):**
- The curriculum's curve-sketching expectation centres on **polynomial** functions. Full sketches of **rational functions with asymptotes, holes, LOAs and crossing checks** (Days 4–5, test Q4, Q5, Q8) go further. They are standard in the Nelson *Calculus & Vectors 12* curve-sketching chapter, which this course clearly follows.
- Example 1c (x^(1/3), vertical-tangent critical point) and Example 1d (a function with a hole) also go beyond polynomials.
- Keep all of these in, since they are on the test, but tag them as "extension" in the outline if needed.
- Not covered in these materials: sketching f from given conditions or a graph of f' (only an f'' graph appears, in Q6), cusps beyond the x^(1/3) case, and limits at infinity.

---

## 5. Practice-generator skills

Difficulty runs 1 (easiest) to 5. "Mirror" means the exact layout and method the generator's worked solution must show.

| # | Skill | Difficulty | Function pattern | Method to mirror |
|---|---|---|---|---|
| S1 | Critical numbers + first derivative test (classify each one) | 1–3 | Cubics/quartics/quintics with integer critical values. Include a **repeated root of f'** (no sign change, e.g. 3x²(4x − 3), −5x²(x − 1)(x − 3)) and product-form inputs like (x − a)²(x − b) | Differentiate → "let f'(x) = 0" → factor → sign line (+ve/−ve, ↗↘, labels) → f-values to 2 dp → "∴ local max at (…)" |
| S2 | Intervals of increase/decrease | 1–2 | Same as S1 | Open intervals, "x ∈ … ∪ …", split at every critical value even without a sign change, "+∞" |
| S3 | Critical numbers where f' DNE or f has a hole | 3–4 | x^(1/3), x^(2/3), x²(1 − a/x) | Mark the DNE or excluded x on the sign line and test both sides; conclude whether it's an extremum or not |
| S4 | Concavity + POIs from f'' | 1–3 | Quartics like ax⁴ + bx³ giving f'' = cx(x − d); include **f'' = −12x² (zero with no sign change → no POI)** | "let f''(x) = 0" → sign line with up/down and +/− → POI coordinates → concave up/down intervals |
| S5 | Second derivative test (only this method accepted) | 2–4 | Polynomials with 2–3 critical values, including a critical value where **f''(c) = 0 → "inconclusive", then fall back to the first derivative test** | Find c from f' = 0 → evaluate f''(c) for each → "∵ f''(c) > 0 ∴ local min" → coordinates |
| S6 | Full polynomial sketch | 3–5 | Cubic/quartic. Either factorable by the factor theorem (provide a rational root), or with a messy x-intercept **given** as ≐ value | Full checklist steps 1–8 (§3), both sign lines, labelled sketch |
| S7 | Asymptotes and holes of a rational function | 2–4 | Factored or partly factored numerator over a quadratic with one cancelling factor. Degree differences of 0, 1 and ≥ 2 | Factor → cancel → hole by substituting into the simplified form → VA → HA by degree rule or leading-coefficient ratio → LOA by long division quotient → boxed summary with "none" |
| S8 | "Circle every asymptote type" classifier | 2–3 | Sets of 3 rationals; include the **trap** where the numerator factors to cancel the only denominator factor (a line with a hole → "No asymptotes"), and powered factors ((x + 2)⁴ over degree 3 → LOA) | Factor first, then apply the degree rules; multi-select answer |
| S9 | Does f cross its HA/LOA? | 2–3 | Cases with a solution (crosses at a point) and with none (constants contradict) | Set f(x) = asymptote → cross-multiply → solve → "crosses at (…)" or "no solution ∴ does not cross" |
| S10 | Full rational sketch with **f' and f'' given** | 4–5 | 1/(quadratic), linear/linear, x/((x + a)(x − a)), (ax² + b)/x³, or a cubic/quadratic with a hole and LOA | Rational checklist (§2 Lesson 7). VAs and holes go on both sign lines; concavity change at a VA is **not** a POI; labelled sketch with dashed asymptotes and an open-circle hole |
| S11 | Read an f'' (or f') graph | 1–2 | A parabola or cubic graph of f'' with integer zeros | State the rule first → read the sign from the graph → intervals |
| S12 | Absolute extrema of polynomials on ℝ (conceptual) | 2 | Even vs odd degree, leading-coefficient sign | Sketch an example plus a one-line justification (even degree has an absolute min or max; odd degree has none) |

Answer-checking notes:
- Accept exact or 2-dp values.
- Require coordinates as ordered pairs.
- Require open intervals with the house splits.
- Require "none" for asymptotes and intervals that don't exist.
- Don't accept reversed intervals.
