# Extra Calc Tests: Set 3 and Set 4 (AP), analysis

Source: Drive folder "Extra Calc Tests":
- **CALC TESTS SET 3** (folder `15NygHbPCbKjUQoufs3zU6uXvJvlVkqn3`): 29 phone photos.
- **CALC TESTS SET 4 (AP)** (folder `11MsCvFqs5zhmDBvsOF3goRy3UhpkmsR7`): contains only the subfolder `tests` (`1uxs0J98eZu6mN06btTiNJDItt6cP2btO`), which holds 62 phone photos.

Local copies are in `docs/curriculum/raw/extra-set3/` and `docs/curriculum/raw/extra-ap/`.

> **Important framing.** Neither folder contains lesson notes. Both hold **tests and quizzes only**, and most of them are student-completed and teacher-marked. Section 2 therefore cannot list lessons "exactly as the notes present them". It instead gives the **unit sequence and per-unit rules, notation and required methods as the tests reveal them**: instructions, mark allocations, teacher margin comments and the expected solution layouts. Every test question is treated as a worked example, with a paraphrased problem, the full method in the teacher's expected layout and a verified final answer. Where a student's answer on the page was wrong, the correct answer is given and the slip is flagged.
>
> Student names visible on the papers have been deliberately omitted. Questions are paraphrased. The math expressions are kept only so the answers can be checked. When generating questions, reuse the **structure and numbers pattern**, not these exact items.

---

## 1. Files read

Every photo was downloaded, decoded and **viewed as an image**. The Set 3 photos are 2736×3648. The AP photos are 4000×3000; each page was rotated upright (several were sideways or upside down) and zoomed where needed. `read_file_content` OCR was tried on two photos. It was too garbled to use for the handwritten math, so all content below comes from the images. **All 91 photos were viewed: 29 + 62.**

### Set 3: 29 photos, grouped into 6 tests (all MCV4U-style; one is marked "MCV 4UI F23")

| Test | Photos (IMG_20240206_…) | Pages |
|---|---|---|
| S3-A Unit #1 Test: Derivatives (/50) | 214705_1, 214740, 214751, 214800, 214808 | 5/5 |
| S3-B Unit #2 Test: Derivative Applications (/50) | 215007, 215019, 215028, 215037, 215043, 215050 | 6/6 |
| S3-C Unit #3 Test: Derivatives of Exponential & Logarithmic Functions (/50, **blank copy**) | 215136, 215144, 215149, 215157, 215201 | 5/5 |
| S3-D Unit #4 Test: Optimization (/50, "MCV 4UI F23") | 215250_edit…, 215313, 215317, 215322, 215330 | 5/5 |
| S3-E Unit #5 Quiz: Derivatives of Trigonometric Functions (/30) | 215430_edit…, 215447, 215455 | 3/3 |
| S3-F Unit #5 Test: Curve Sketching & Derivatives of Trig Functions (/50) | 215517, 215527, 215534, 215543, 215548 | 5/5 |

### Set 4 (AP): 62 photos, grouped into 12 tests (all photos dated 2023-09-25)

| Test | Photos (IMG_20230925_…) | Pages |
|---|---|---|
| AP-1 Calculus #1 Test: Limits & Continuity (MCV 4UW F22, /50 = GC part /5 + non-GC part /45) | 133845, 133853, 133904, 133908, 133917 | 5/5 |
| AP-2 Calculus #2 Test: Derivatives (MCV 4UW F22, /50) | 133927, 133936, 133944, 133951, 133955 | 5/5 |
| AP-3 Calculus #3 Test: Implicit Differentiation & Related Rates (MCV 4UW F22, /50) | 134005, 134012, 134016, 134022, 134026, 134033 | 6/6 |
| AP-4 Calculus #4 Test: Derivative of Exponential, Logarithmic and Inverse Trig Function (MCV 4UW F22, /50) | 134045, 134052, 134056, 134057 (duplicate of p3), 134104, 134112 | 5/5 |
| *(no "Calculus #5" test is in the folder)* | | |
| AP-6 Calculus #6 Test: Curve Sketching (MCV 4UW F22, /50) | 134123, 134133, 134137, 134149, 134153 | 5/5 |
| AP-7 Calculus #7 Quiz: Integrals (MCV 4UW **F17**, /22) | 134205 | **1 of 2**: page 2 was never photographed |
| AP-8 Calculus #7 Test: Integrals (MCV 4UW F22, /50, GC part + no-calculator part) | 134215, 134224, 134231, 134234, 134242 | 5/5 |
| AP-9 Calculus #8 Test: Applications of Integration (MCV 4UW F22, /54) | 134253, 134303, 134306, 134314, 134326, 134318 | 6/6 |
| AP-10 Unit #6 Test: Geometric Vectors (MCV 4UI F22, /50) | 134336, 134343, 134346, 134352, 134355, 134356 (duplicate of p5) | 5/5 |
| AP-11 Unit #7 Test: Algebraic Vectors (MCV 4UI F22, /50) | 134405, 134413, 134416, 134421, 134423, 134428 (blurry duplicate), 134430 | 6/6 (p6 is a formula sheet) |
| AP-12 Unit #8 Test: Lines in a Plane (MCV 4UI F22, /50) | 134446, 134511, 134516, 134524, 134528 | 5/5 |
| AP-13 Unit #9 Test: Equations of Planes (MCV 4UI F22, /50) | 134540, 134548, 134551, 134557, 134600 | 5/5 |

**Two facts about the course structure come from these tests:**
1. In the regular MCV4UI course, the vectors tests are numbered **Units #6–#9**. This matches Set 3, where calculus runs **Units #1–#5**. So the owner's "Units 1–5" is the whole calculus half of the course.
2. The "AP" set is a calculus-enriched section, coded "MCV 4UW". It runs 8 calculus tests: limits → derivatives → implicit/related rates → exp/log/inverse trig + l'Hôpital → (missing #5) → curve sketching + Rolle/MVT → integrals → applications of integration. Its vectors tests are the same regular MCV4UI Units 6–9.

---

## 2. Unit sequence, rules, notation, methods and worked examples (derived from the tests)

### 2.0 Course-wide conventions (appear on almost every test)

- **"Solutions should demonstrate good mathematical form. Show all your work for full marks."** Many questions add "as demonstrated in class". That phrase marks a **required layout**, and marks are deducted when it is skipped (see 2.1, Q7, and 2.5, Q3).
- **Answer form is always specified:** "positive exponents", "single fraction", "factored form", "standard form" (for tangent lines, Ax + By + C = 0), "exact answers", "rationalize the denominator", "natural logarithms only".
- **Notation:** prime notation f′(x), and **Leibniz notation for the differentiation step**. Chain links are written with the inner function as the variable, e.g. `d(3x+7)^5/d(3x+7) · d(3x+7)/dx`. Implicit derivatives are written as `d(y³)/dy · dy/dx`. A question often says "write Leibniz for the differentiation step, then give the final answer in prime notation".
- **Rejected roots are labelled "inadmissible"**, e.g. s = −10, c = −5 or x = 25 + 5√7.
- **"If there are none, specifically state that there are none"** applies to extrema, POIs, asymptotes and increasing intervals.
- **Conclusions are full sentences with units.** Related rates must use the words **increasing/decreasing**.
- **Domain** is written in set-builder notation, {x | x ≤ 4, x ∈ ℝ}, and intervals as x ∈ (a, b) ∪ (c, d).
- **Calculator policy differs by test.** Derivative-rule tests are no-calculator. Optimization and curve sketching allow calculators, with y-values rounded to 1 or 2 decimals and x-values left exact.

### 2.1 Unit 1: Derivatives (S3-A). AP equivalents: AP-1 (limits) and AP-2 (derivatives)

**Learning goals evidenced:** limit laws; domain of f and f′; continuity vs. differentiability; power, sum, product, extended product, quotient and chain rules; proof of the quotient rule; tangent lines; recognising a difference quotient as f′(a).

**Rules and notation:** f′(x), dy/dx and d[f(x)]/dx. Limit laws are applied "one at a time". The final step uses "Limit Law #1 and #2" (lim c = c and lim x = a). The chain rule is the **"composition of functions approach"**: h = f[g(x)], h′ = f′[g(x)]·g′(x). The quotient rule appears as m(x)/n(x) → [m′n − n′m]/[n]².

**Worked examples (S3-A, 14 questions, 50 marks, no calculator, 5 pages):**
1. **[2] Domain of f and f′ for a square root (√(4 − x)).** Rewrite as (4 − x)^{1/2}, then f′ = ½(4 − x)^{−1/2}(−1) = −1/(2√(4 − x)). D_f = {x | x ≤ 4}; D_f′ = {x | x < 4}, because the denominator ≠ 0.
2. **[2] Two distinct reasons why a function discontinuous at x = 1 is not differentiable there.** Accepted: x = 1 is not in the domain (a hole or vertical asymptote, so the difference quotient cannot be formed); a jump means the left and right limits of the difference quotient differ, so no unique tangent exists. The student offered "cusp" and lost a mark. **Teaching point:** a cusp makes a *continuous* function non-differentiable, so it is not a discontinuity reason.
3. **[4] Limit laws, one law per step.** For a rational expression in x² and √x as x → 4: apply the quotient law, then the difference law, then the power, root and constant-multiple laws, then substitute (LL#1, #2). Answer: (16 − 2)/(8 − 5) = **14/3**. The laws need not be numbered.
4. **[4] Basic rules with positive exponents.** Derivative of a constant (√2) → 0. 3/x → 3x^{−1} → **−3/x²**. x/5 − 6/∛x → (1/5)x − 6x^{−1/3} → **1/5 + 2/x^{4/3}** ("not necessary as a single fraction").
5. **[4] Tangent line in standard form to x³√(x − 3) at (4, 64).** Product rule: f′ = 3x²(x−3)^{1/2} + x³·½(x−3)^{−1/2}. **Factor out the lowest power** x²(x−3)^{−1/2} to get x²(7x − 18)/(2(x−3)^{1/2}). So m = f′(4) = 80. Point-slope gives y − 64 = 80(x − 4), so **80x − y − 256 = 0**.
6. **[3] Points where the tangent is parallel to a given line (slope 4) on a cubic.** Set 3x² − 6x + 4 = 4, so 3x(x − 2) = 0 and x = 0, 2. Substitute into f to get **(0, −1), (2, 3)**.
7. **[3] Fourth root of a quadratic, "composition of functions approach … as demonstrated in class".** Required layout: let f(x) = x^{1/4}; let g(x) = 5x² − 3x + 8; h = f[g(x)]; then state f′(x), f′[g(x)] and g′(x); then h′ = f′[g(x)]·g′(x) = ¼(5x² − 3x + 8)^{−3/4}(10x − 3) = **(10x − 3)/(4(5x² − 3x + 8)^{3/4})**. *The student skipped the f′(x), f′[g(x)] and g′(x) lines and lost 1 mark, so the layout itself carries marks.*
8. **[3+4] "Differentiate as written" (no Leibniz needed).**
   - (a) Product √x·(quartic). Factor out x^{−1/2} to get **(9x⁴ − 7x³ + 1)/(2x^{1/2})**.
   - (b) Quotient (x² + 5x)/(3x − 2) → **(3x² − 4x − 10)/(3x − 2)²**.
9. **[4] Extended product rule, evaluate f′(1), "do NOT expand first".** f = x²(2x^{−3} − 1)(5 − x^{−1}). The rule is f′ = u′vw + uv′w + uvw′. At x = 1: 2·1·4 + 1·(−6)·4 + 1·1·1 = **−15**. (The student wrote −27; −15 is correct.)
10. **[5] Product of two powers, Leibniz notation shown, factored form.** For (3x+7)⁵(2 − 2x⁴)⁶, write the chain links as d(3x+7)⁵/d(3x+7) · d(3x+7)/dx, and likewise for the second factor. Factor out 3(3x+7)⁴(2 − 2x⁴)⁵, then factor 2 from (2 − 2x⁴). Result: **−192(3x+7)⁴(1 − x⁴)⁵(29x⁴ + 56x³ − 5)**. The student further factored 1 − x⁴ = (1 + x²)(1 + x)(1 − x).
11. **[4] Power of a quotient, single fraction, factored, positive exponents.** ((1 − 5x)/(3 + 2x²))³ → chain, then quotient → **3(1 − 5x)²(10x² − 4x − 15)/(3 + 2x²)⁴**.
12. **[4] Prove the quotient rule.** Method: f = m/n, so f·n = m. Apply the **product rule**: f′n + fn′ = m′, so f′n = m′ − (m/n)n′. Combine over n and divide: f′ = (m′n − n′m)/[n]². **This differs from the common first-principles proof: the teacher derives it from the product rule.**
13. **[3] Nested abstract chain rule h(f[x + g(x)]).** Leibniz: d[h(f[…])]/d(f[…]) · d(f[…])/d[x + g(x)] · d[x + g(x)]/dx, then prime notation: **h′(f[x+g(x)])·f′[x+g(x)]·[1 + g′(x)]**.
14. **[1] Recognising a limit as a derivative.** Given f = 1/x² and f′ = −2/x³, the limit lim_{h→0}(f(4+h) − 1/16)/h equals f′(4) because 1/16 = f(4). Answer: **−1/32**.

*Note:* this Unit 1 test has **no explicit first-principles derivative** question. First principles appears only implicitly, in Q14. The AP set never asks for one either.

**AP-1 (Limits & Continuity) worked examples.** GC part /5 and non-GC part /45, "clearly explain your solutions":
- **[5] IVT root location, without a graphing calculator.** For a cubic on [1, 2]: f is a polynomial, so it is continuous on [1, 2]; f(1) = −1 < 0 < f(2) = 8; by the IVT there is c ∈ (1, 2) with f(c) = 0. Then (b) uses the GC: root ≈ **1.206**.
- **[3] Reading limits from a graph:** one-sided limits at 0⁻ and 0⁺, at a vertical asymptote (+∞), at a hole (value 1), at a vertical asymptote with opposite-sign sides (DOES NOT EXIST), and as x → +∞.
- **[4] Limit laws:** √(3x² + 1)/(x² − 1) at x = 4. Each law shown, then **7/15**.
- **[16] Limits, "if DNE give a PRECISE explanation":**
  - direct substitution of a trig quotient at π/2 → **5**;
  - a one-sided limit with a nonzero numerator over 0⁻, using a sign analysis "+ve/−ve" → **−∞**;
  - a radical over a product, multiplying by the **conjugate** → **1/30**;
  - a **difference-of-cubes** factor-and-cancel → **9/5**;
  - an absolute value over a quadratic: rewrite |x − 2| as −(x − 2) for the left-hand limit and +(x − 2) for the right-hand limit, giving LHL = −1/12 and RHL = 1/12 → **DNE**;
  - a limit at −∞ of √(3x² + 2)/(x² + 6): **divide by the highest power in the denominator**. Answer **0** (the student wrote +∞, marked wrong);
  - a one-sided limit of the greatest-integer function [[x]] at 1⁻ → **0**.
- **[3] Squeeze theorem:** both bounds → 1 at x = −1. Conclude "by the squeeze theorem…" → **1**.
- **[6] Slant asymptote by long division:** the quotient is 5x + 5. For end behaviour, take lim [f − (5x + 5)] by dividing by x³. As x → −∞ this is **0⁻ (f below the SA)**; as x → +∞ it is **0⁺ (f above)**.
- **[4] True/false with an explanation or counterexample:**
  - "Not continuous ⇒ removable discontinuity" is **False**. Counterexamples are jump and infinite discontinuities.
  - "f continuous at 5, f(5) = 2 ⇒ lim_{x→2} f(4x² − 11) = 2" is **True**, because the inner expression → 5 and f is continuous there.
- **[1] MC piecewise limit:** a and b chosen so both one-sided limits equal 7 → a = 3, b = 1.
- **[8] Piecewise function:**
  - (a) sketch it (open and closed dots, ruler);
  - (b) continuity at x = 2 "as demonstrated", via the **3-part test**: g(2) exists; LHL = RHL = 1, so the limit exists; the limit equals g(2), so g is continuous;
  - (c) a one-sided limit → −1, and a two-sided limit with LHL 2 and RHL −1 → DNE.

**AP-2 (Derivatives, F22) worked examples.** No calculator:
- **[3] Trig limit:** sin 5θ/sin 2θ = (sin 5θ/5θ)(2θ/sin 2θ)(5/2). State "as θ → 0, 5θ → 0". Answer **5/2**.
- **[2] Differentiability from a graph:** not at the endpoints x = −5 and x = 3; not at the cusp x = −1.
- **[4] Sketch f′ from a graph of f** (graphical differentiation).
- **[3] Differentiability of a piecewise function at 2.** First test continuity: LHL 4 ≠ RHL 10, so it is not continuous and therefore **not differentiable**.
- **[2] Term-by-term Leibniz:** 6∛(x²) + 8/x³ − 4 → **4/∛x − 24/x⁴**.
- **[1] (n+1)th derivative of xⁿ** → **0**.
- **[2] True/false:** d/dx √f(x) = f′(√x)/(2√f(x)) is **False**. The correct form is f′(x)/(2√f(x)).
- **[4] Quotient at x = π/3** with special triangles drawn. Final answer as a single fraction with no fractions inside: **(−3π√3 − 18)/(2π³)**.
- **[5] Tangent in standard form** to sin x·cos²x at π/4. f′ = cos³x − 2sin²x·cos x, so m = −√2/4. Line: **4x + 8√2·y − 4 − π = 0** (or an equivalent form).
- **[3] Composition layout** for 3/(quadratic) → **−3(4x − 5)/(2x² − 5x + 1)²**.
- **[4] 3-link Leibniz chain**, sin[cos(2x + 1)] → **−2cos[cos(2x+1)]·sin(2x+1)**.
- **[3] Extended product rule at x = 1**, no expanding → **60**.
- **[3] Chain rule from a table of values**, h = g(f(x)) → h′(2) = g′(f(2))·f′(2) = 3·4 = **12**. The printed question was missing h's definition; the student assumed g∘f.
- **[11] "Do NOT re-write first":**
  - a quotient → **−4x³(x² + 1)/(2x² + 1)²**;
  - a product of powers → **6x(3x² − 1)⁴(x³ + 2)³(11x³ − 2x + 10)**;
  - a power of a quotient → **−190(3 − x)⁹/(4 + 5x)¹¹**.

### 2.2 Unit 2: Derivative Applications (S3-B). AP equivalent: AP-3

**Goals evidenced:** higher-order derivatives; motion (s, v = s′, a = v′); implicit differentiation with Leibniz; related rates.

**Required related-rates template**, from a boxed instruction on S3-B. It is word-for-word the same on AP-3 except that AP-3 uses "Find:" in place of "DETERMINE:" and has no "CONSTANTS:" line:
- "let" statements (if requested) and a diagram (if requested);
- `DETERMINE: ___ at the instant when ___` (with units);
- `GIVEN: ___` (with units);
- `CONSTANTS: ___` (with units);
- a primary equation;
- a full algebraic solution;
- any additional calculations;
- an appropriate conclusion. AP-3 adds that the conclusion **must use the words increasing or decreasing**.

Answers are exact; "not necessary to rationalize".

**Distinctive methods:**
- Differentiating the primary equation **with respect to t, applying the product rule when two quantities vary** (V = πr²h with both r and h changing).
- For constant-rate fill or leak problems, find the current volume with **V = V_init + (dV/dt)·t**, then the radius.
- Cones: **similar triangles** to eliminate r before differentiating.
- Pythagorean problems: reject the negative root as "inadmissible".

**Worked examples (S3-B, 10 questions, 50 marks, no calculator, 6 pages):**
1. **[4] d³y/dx³ of 3x⁴ + 2/x³ + 16√x** with positive exponents → **72x − 120/x⁶ + 6/x^{5/2}**.
2. **[2+2] Projectile on an "alien planet", s = −3t² + 36t.**
   - Maximum height: v = s′ = 0 at t = 6, so **108 m**.
   - Impact velocity: s = 0 at t = 12, v(12) = −36, so **36 m/s downward**.
3. **[4] Implicit y³ + 2x⁵y = 4x.** Leibniz: d(y³)/dy·dy/dx + [d(2x⁵)/dx·y + dy/dx·2x⁵] = 4. Collect the dy/dx terms → **dy/dx = 2(2 − 5x⁴y)/(3y² + 2x⁵)**.
4. **[4] Implicit (x+4)⁷ + (y+1)⁸ = 3y, without expanding.** Chain-rule Leibniz with inner variables (x+4) and (y+1) → **dy/dx = 7(x+4)⁶/(3 − 8(y+1)⁷)**.
5. **[4] Cylinder with constant volume V = πr²h.** Given dh/dt = 8 mm/s at r = 3 and h = 10. dV/dt = π[2r·(dr/dt)·h + r²·(dh/dt)] = 0, so 60π·dr/dt = −72π and **dr/dt = −6/5 mm/s. The radius is decreasing at 6/5 mm/s.**
6. **[4] Square whose area grows at 16 cm²/min; find ds/dt when A = 100.** A = s², s = ±10 (−10 inadmissible), 16 = 2(10)·ds/dt, so **4/5 cm/min**.
7. **[5] Cylindrical tank, radius 5 m (a CONSTANT), filled at 8 m³/min, at h = 12.** V = 25πh, so **dh/dt = 8/(25π) m/min**. The h value is a distractor.
8. **[7] Leaking spherical balloon, start 66π m³, leak 3π m³/min, after 10 min.** V = 66π − 3π(10) = 36π, so r = 3. dV/dt = 4πr²·dr/dt gives **−1/12 m/min (radius decreasing)**.
9. **[7] Inverted cone draining, height 21 and top radius 7; given dh/dt = −1/(14π) at h = 12. Labelled diagram required.** r = h/3, V = (π/27)h³, dV/dt = (π/9)h²·dh/dt = **−8/7 cm³/min (decreasing)**.
10. **[7] Two cars approaching a right-angle intersection at 60 and 70 km/h, at 4 km and 3 km. Diagram and let statements required.** c² = x² + y², c = 5, 2c·dc/dt = 2x·dx/dt + 2y·dy/dt, so **dc/dt = −90 km/h (distance decreasing)**.

**AP-3 worked examples (F22, /50, 6 pages):**
- **[3] f″ of a linear-over-linear function** → f′ = −22/(4x − 5)², then **f″ = 176/(4x − 5)³**.
- **[4] First four derivatives of cos 3x, then the 26th.** Use the period-4 pattern: 26 ≡ 2 (mod 4), so **f⁽²⁶⁾ = −3²⁶·cos 3x**. Use one notation consistently.
- **[6] Implicit tangent line** for sin(x+y) = xy at (π, 0). Leibniz gives dy/dx = (y − cos(x+y))/(cos(x+y) − x) = −1/(1+π) at the point. Line: **x + (1+π)y − π = 0**.
- **[8] Particle s = −t³ + (21/2)t² − 30t:**
  - at rest when t = 2 and t = 5;
  - at t = 1, v = −12, so it is moving backward;
  - total distance over the first 5 s = |s(2) − s(0)| + |s(5) − s(2)| = 26 + 27/2 = **79/2 m** (the student made an arithmetic slip);
  - at t = 4, v = 6 and a = −3, opposite signs, so it is **slowing down**.
- **[6] Inflating balloon:** V = 0 + 3π(12) = 36π, so r = 3 and **dr/dt = 1/12 m/min, increasing**. The student wrote m/s and lost ½ mark for units.
- **[8] Conical stone pile**, base diameter = height = 14: r = h/2, V = πh³/12, so **dh/dt = 1/(12π) m/s**.
- **[6] Cylinder with r decreasing 0.5 cm/min and V constant**, written as "Constant: V" → **dh/dt = 4 cm/min (increasing)**.
- **[9] Spotlight and shadow on a wall 12 m away; man 2 m tall walking at 2 m/s, 4 m from the wall.** Similar triangles give x·h = 2(x + y). Differentiate with the product rule; h = 3, so **dh/dt = 3/4 m/s (increasing)**. Simpler alternative: h = 24/x.

### 2.3 Unit 3: Derivatives of Exponential & Logarithmic Functions (S3-C, blank). AP equivalent: AP-4

**Rules evidenced:**
- d/dx eˣ = eˣ; d/dx aˣ = aˣ ln a.
- d/dx ln x = 1/x; d/dx log_a x = 1/(x ln a).
- Log laws are used *before* differentiating: product, quotient and power laws.
- Chain rule in Leibniz form, or the composition layout.
- **Final answers: single fraction in factored form**; sometimes "natural logarithms only" (convert log_a x = ln x/ln a).
- No calculators.

**Worked examples (S3-C, 11 questions, 50 marks; answer key computed here because the copy is blank):**
1. **[2] Combine 2 ln x − 5 ln y** → **ln(x²/y⁵)**.
2. **[5] Four short derivatives:**
   - e⁴ is a constant → 0;
   - 2^{(5x² − 1)} → **10x·ln2·2^{5x²−1}**;
   - log₃(9x² − 8) → **18x/((9x² − 8)·ln 3)**;
   - e^{√x} → **e^{√x}/(2√x)**.
3. **[3] ln(2x⁵ + 7x) by composition of functions** → **(10x⁴ + 7)/(x(2x⁴ + 7))**.
4. **[3] e^{log x} (common log), Leibniz** → **e^{log x}/(x ln 10)**.
5. **[4] Tangent in standard form to x(ln x)³ at x = e.** f(e) = e, f′ = (ln x)²(ln x + 3), so m = 4. Line: **4x − y − 3e = 0**.
6. **[3] log₆(9x − 5)⁴, Leibniz** → **36/((9x − 5) ln 6)**. Using the power law first is the quick route.
7. **[3] 2x³e^{6x−7}, factored** → **6x²e^{6x−7}(1 + 2x)**.
8. **[4+4] Two log derivatives:**
   - ln((3x+1)/(5x−4)): split with log laws → **−17/((3x+1)(5x−4))**;
   - √(log₆(x + eˣ)) → **(1 + eˣ)/(2 ln6·(x + eˣ)·√(log₆(x + eˣ)))**.
9. **[5+5] Implicit with logs, Leibniz:**
   - log₄y − 7x = 2^y → **dy/dx = 7y·ln4/(1 − y·2^y·ln2·ln4)**;
   - ln(xy) = e^{x+y}: expand to ln x + ln y first → **y(x·e^{x+y} − 1)/(x(1 − y·e^{x+y}))**.
10. **[4] log₅x · 5ˣ, natural logs only** → **5ˣ(1 + x·ln5·ln x)/(x ln 5)**.
11. **[2+3] Exponential appreciation V = 500(2)^{t/10}** (purchase year as t = 0).
    - (a) "Current value": depends on the year the test was written. If written in 2023, t = 20 gives **$2000**.
    - (b) V′(t) = 50·ln2·2^{t/10}, so V′(30) = **400 ln 2 dollars/year**.

**AP-4 extras (calculators permitted):**
- **[3] Match graphs** to ln x, −ln x, eˣ, (0.8)ˣ, ln(−x), with e^{−x} left unused.
- **[5] Inverse-function derivative:** find f⁻¹(8) by inspection (= 2), then (f⁻¹)′(8) = 1/f′(f⁻¹(8)) = **1/14**.
- **[4] Sketch arctan x:** 5 exact points, horizontal asymptotes y = ±π/2, D = ℝ, R = (−π/2, π/2).
- **[3] Exact inverse-trig values:** arcsin(−1/√2) = −π/4; tan(arccos(2/5)) = √21/2, via a reference triangle.
- **[5] Newton's law of heating/cooling:** T − T_s = (T₀ − T_s)e^{kt} → **T = −280(15/28)^{t/10} + 350**.
- **[8] l'Hôpital's rule**, marked by writing **"H" above the equals sign**:
  - x3ˣ/(3ˣ − 1) → 1/ln3;
  - ln(tan x) as x → 0⁺, by substituting u = tan x → −∞;
  - arcsin x / x → 1;
  - x·sin(π/x) as x → −∞, rewritten as 0/0 → π.
- **[14] Mixed derivatives:**
  - 4^{ln x} → ln4·4^{ln x}/x;
  - e^{cos x²} → −2x·sin(x²)·e^{cos x²};
  - log₅(xeˣ) → (1 + x)/(x ln5);
  - ln|x² + 2x| → 2(x+1)/(x(x+2)), with restrictions x ≠ 0, −2;
  - arccos[arctan(ln x)] → a 3-link chain.
- **[4] log₂x/2ˣ in natural logs** → (1 − x·ln x·ln2)/(x·ln2·2ˣ).
- **[4] "Show that" a log derivative** equals a given single fraction (use log laws first).

### 2.4 Unit 4: Optimization (S3-D, "MCV 4UI F23")

**Required template for full solutions:** appropriate "let" statements; a clearly labelled diagram; necessary **restrictions** (as an interval); the equation to be maximized or minimized; critical value(s); **test the necessary values** (endpoints and critical values in the function); an appropriate conclusion.

**"SET-UP ONLY" questions** need let statements, a diagram, restrictions and the objective function **in one variable**, with no expanding required. The test prints "STOP!! DO NOT FIND THE CRITICAL VALUES OR SOLVE."

**Method:** the closed-interval (algebraic) method. Find f′ = 0, then **evaluate f at the endpoints and the critical values** and compare. This is *not* the second-derivative test or a sign chart. Give x exactly and y to 1 decimal. Calculators are permitted.

**Worked examples (8 questions, 50 marks):**
1. **[6] Absolute extrema of a cubic on [1, 7].** f′ = −x²/10 + x/2 = 0 gives x = 0 (inadmissible, outside the interval) and x = 5. Test f(1) ≈ 8.2, f(5) ≈ 10.1, f(7) ≈ 8.8. **Minimum 8.2 at x = 1; maximum 10.1 at x = 5.**
2. **[6] Maximum of v = 20 + 10t·e^{−0.05t} on [0, 40].** Product rule and factor: v′ = ½e^{−0.05t}(20 − t). e^{…} ≠ 0, so t = 20. Test v(0) = 20, v(20) ≈ 93.6, v(40) ≈ 74.1. **Maximum 93.6 m/s at t = 20 s.**
3. **[10] Open box from a 90 × 60 sheet with squares cut from the corners; EXACT dimensions.** V = x(90 − 2x)(60 − 2x) on x ∈ [0, 30]. V′ = 12x² − 600x + 5400 = 0 gives x = 25 ± 5√7; the + root (≈ 38.2) is inadmissible. Test V(0) = 0, V(25 − 5√7) ≈ 28520.3 cm³, V(30) = 0. **Dimensions (40 + 10√7) × (10 + 10√7) × (25 − 5√7) cm.**
4. **[10] Cable from an island 5 km offshore to a plant 10 km along the shore; $4000/km underwater, $2000/km underground.** Total cost C(x) = 4000√(x² + 25) + 2000(10 − x) on [0, 10]. C′ = 0 gives 2x = √(x² + 25), so x = 5√3/3 ≈ 2.9. Test C(0) = $40 000, C(5√3/3) ≈ $37 320.51, C(10) ≈ $44 721.36. **Underground length ≈ 7.1 km.**
5. **[2] Read absolute max and min from a graph on a closed interval.** The minimum occurs at an endpoint.
6. **[5] Set-up only: row-then-run, shortest time.** T(x) = √(x² + 25)/10 + (20 − x)/15, x ∈ [0, 20], using T = d/v.
7. **[5] Set-up only: lamp-shade prism frame from a 360 cm rod.** 8x + 4h = 360, so h = 90 − 2x; V = x²(90 − 2x), x ∈ [0, 45].
8. **[6] Set-up only: cylinder of volume 1000π with 4 < r < 10; top and bottom cost twice the wall rate.** h = 1000/r²; C(r) = 2πrh·k + 2·(2k)·πr², which with k = 1 is 2000π/r + 4πr², r ∈ (4, 10).

### 2.5 Unit 5: Derivatives of Trig Functions (S3-E quiz) and Curve Sketching (S3-F test)

**Trig rules evidenced:**
- (sin x)′ = cos x, (cos x)′ = −sin x, (tan x)′ = sec²x.
- sec x and cot x are done by rewriting as 1/cos x or cos x/sin x and using the quotient rule.
- Special limit lim sin θ/θ = 1, used by **multiplying by k/k** so the argument matches the denominator.
- Special triangles are drawn for exact values.

**S3-E quiz (8 questions, 30 marks, no calculator):**
1. **[2] lim sin 5x/(2x)** → (5/2)·(sin 5x/(5x)) → **5/2**. "Stating a final answer without thorough justification will not earn any marks."
2. **[4+3] Three trig derivatives:**
   - 3sin(2x⁴ − 5) → **24x³cos(2x⁴ − 5)**;
   - 2 sec x, rewritten 2/cos x and quotient rule → **2 tan x sec x**;
   - 2ˣ/tan x, factored → **2ˣ(ln2·sin x·cos x − 1)/sin²x**.
3. **[3] Prove (cot x)′ = −csc²x, "show ALL steps".** Quotient rule gives (−sin²x − cos²x)/sin²x. **The teacher's margin note flags a "missing step":** factor to −(sin²x + cos²x)/sin²x and cite the Pythagorean identity before −1/sin²x = −csc²x. (Lost ½.)
4. **[4] 4-link Leibniz chain**, tan[sin(e^{2x})] → **2e^{2x}·cos(e^{2x})·sec²[sin(e^{2x})]**.
5. **[3] cos[(3x² + 7)⁴]** → **−24x(3x² + 7)³·sin(3x² + 7)⁴**.
6. **[3] tan(ln x) by the composition layout** → **sec²(ln x)/x = 1/(x·cos²(ln x))**.
7. **[5] Tangent in standard form to x·sin 2x at π/2.** Point (π/2, 0), m = −π, so **πx + y − π²/2 = 0**, preferably written as **2πx + 2y − π² = 0**. The student lost a mark with "standard form" circled, so integer coefficients are likely expected.
8. **[3] POI of cos x + x²/4 on [0, π].** f″ = −cos x + ½ = 0 gives x = π/3. A sign chart (− then +) confirms a **POI at x = π/3**.

**Curve-sketching vocabulary (S3-F and AP-6):**
- **"First Derivative Test":** set f′ = 0, then a sign chart showing **sign factors**, e.g. (+)(−)(+), with ↗ and ↘ arcs drawn above it. Then max/min points and increasing/decreasing intervals.
- **"POI Test":** set f″ = 0, then a sign chart with ∩/∪ arcs. Then the POI and concave up/down intervals.
- **"Second Derivative Test"** is demanded explicitly when wanted: "No marks will be awarded for using a different method". If f″(c) = 0, write **"cannot use second derivative test"**.
- Sign charts must include **holes and vertical asymptotes as breakpoints**.
- Asymptotes are labelled **VA, HA and LOA** (linear oblique asymptote). The LOA comes from **long division**.
- **"Does f cross the asymptote?"** Set f = the HA or LOA and solve. A solution means it crosses at that point; "0x = c, no solution" means it does not cross.
- Intercepts are found "as demonstrated in class": for the x-intercept, let y = 0; for the y-intercept, let x = 0.
- **Many curve-sketching questions supply f′ and f″** so the student only analyses them.

**S3-F test (7 questions, 50 marks, calculator, exact x and y to 2 decimals):**
1. **[11] Factored cubic (x+1)(x−2)(x−4), with f′ and f″ given.**
   - Critical numbers x = (5 ± √19)/3. **Local max ((5 − √19)/3, 8.21); local min ((5 + √19)/3, −4.06).** Increasing on (−∞, (5−√19)/3) ∪ ((5+√19)/3, ∞); decreasing between.
   - **POI (5/3, 2.07)**; concave down on (−∞, 5/3), concave up on (5/3, ∞).
   - Sketch.
2. **[15] Rational function (x² − 9)/(x² − x − 12).**
   - Factor: there is a **hole at (−3, 6/7)** and a VA x = 4; the simplified form is (x − 3)/(x − 4). HA y = 1; LOA none.
   - Crossing check: 1 = (x−3)/(x−4) gives 0x = 1, so it does not cross. The teacher's note says this check is not needed for the linear/linear form.
   - Intercepts: x = 3 and y = 3/4.
   - f′ = −1/(x−4)² ≠ 0, so **no max or min and no increasing interval**; decreasing on (−∞, −3) ∪ (−3, 4) ∪ (4, ∞).
   - f″ = 2/(x−4)³: **no POI**; concave down on (−∞, −3) ∪ (−3, 4), concave up on (4, ∞).
   - Sketch with the hole shown as an open circle.
3. **[10] Rational function with given data** (local max (7/3, 3.13), etc.).
   - VA x = 1, HA y = 2, LOA none.
   - Crosses the HA: 2(x−1)² = (2x−3)(x+1) gives x = 5/3, so **it crosses at (5/3, 2)**.
   - f″ = 6(x−3)/(x−1)⁴: **POI (3, 3)**; concave down on (−∞, 1) ∪ (1, 3), concave up on (3, ∞).
   - Sketch.
4. **[5] Second derivative test on x⁴/4 − 2x³.** Critical numbers x = 0 and 6. f″(0) = 0, so the test cannot be used; f″(6) = 36 > 0, so there is a **local min (6, −108)**; conclude no local max.
5. **[4] (2x² − x − 1)/(x + 1).** There is no HA. Long division gives **LOA y = 2x − 3** (remainder 2). Crossing check: (2x − 3)(x + 1) = 2x² − x − 1 gives −3 = −1, no solution, so **it does not cross**. (The student's division slip gave 2x + 1.)
6. **[2] Read a graph of f′ (a line with zero at −2).** f is increasing on (−2, ∞) because f′ > 0, and **decreasing on (−∞, −2)**. (The student omitted the decreasing part.)
7. **[3] Find c and d so (1, −9) is a POI of 2x³ + cx² + d.** f″ = 12x + 2c = 0 at x = 1 gives c = −6; f(1) = −9 gives d = −5.

**AP-6 (Curve Sketching, F22) extras:**
- **[4] Rolle's theorem** on sin 2x over [π/12, 5π/12]: verify continuity, differentiability and f(a) = f(b), then solve f′(c) = 0 → c = π/4.
- **[5] "At most one root" argument:** the IVT for existence, then Rolle's theorem with a negative discriminant of f′ for contradiction → exactly one root.
- **[5] Mean value theorem** for 1/x on [1, 3] → c = √3 (−√3 inadmissible).
- **[5] Second derivative test** on x − 2sin x over [0, 2π]. "State the related acute angle (RAA)" when solving trig equations: cos x = ½ gives RAA π/3, so x = π/3 and 5π/3. **Local min (π/3, −0.68); local max (5π/3, 6.97).** The student used −π/3, which is outside the interval.
- **[5] ln x/x** → increasing (0, e), decreasing (e, ∞), local max (e, 0.37).
- **[5] POI of xeˣ** → (−2, −0.27); concave down (−∞, −2), concave up (−2, ∞).
- **[10] Quartic 2x² − x⁴:** local max (±1, 1), local min (0, 0), POIs (±1/√3, 0.56).
- **[11] Rational function:** VA x = 2, HA y = 2, crosses the HA at (14/9, 2), local min (10/9, −3.06).

### 2.6 Beyond Units 1–5 (AP calculus extras and the vectors units)

- **AP-7 quiz (only page 1 of 2 was photographed):**
  - [5] upper sum for 1 + sin x on [0, π] with n = 4: Δx = π/4, giving **π(6 + √2)/4 ≈ 5.82** (the student wrongly used Δx = π);
  - [5] midpoint Riemann sum M₆ for √x − 3 on [4, 10]: state Σ f(x_i*)Δx → **−2.2477**.
- **AP-8 (integrals):**
  - GC definite integrals: 1.099 and 0.842; midpoint sum M₃ = 5.354; GC value 5.3093285;
  - area accumulation g(x) = ∫f from a graph made of a semicircle and a line: g(3) = 9 − 2π, g(x) = 0 at x = √(2π), g′(5) = f(5) = 10 by FTC1;
  - total distance from |v| → 12 m; meaning of ∫P′ as net change;
  - basic antiderivatives; u-substitution "as demonstrated", e.g. ∫x(2x−1)⁶dx;
  - definite integrals including ∫|x − 3| = 5/2, ∫4/(1+t²) = π, and a u-substitution with changed limits → cos(½) − 1.
- **AP-9 (applications of integration, /54):**
  - area between curves with respect to x (4/3) and with respect to y (64/3);
  - disks: π(e² − 1)/2 and 32π; washers about x = 2 → 3π/5; washer set-up about y = 2;
  - shells: 9π/2, plus a shell set-up; method of choice about y = −1 → 104π/15;
  - average value: ln 4/3; MVT for integrals: c = 2, 4;
  - cross-sections that are equilateral triangles on a disk: ∫√3(9 − x²)dx.
- **Vectors Units 6–9 (regular MCV4UI).** These are *outside the Units 1–5 focus* but are the same course:
  - geometric vectors: a hexagon of equal vectors, bearings by the cosine and sine laws, resultant and equilibrant forces, three-force equilibrium (angle 151°), river crossing and airplane/wind problems;
  - algebraic vectors: 3D sketching, collinearity by scalar multiples, dot product = 0, cross product, triangle angle and area, projection, work, proving |a × b| = √((a·a)(b·b) − (a·b)²);
  - lines: direction and normal vectors, vector/parametric/scalar forms, point-to-line distance, coincident and skew lines;
  - planes: the scalar equation from 3 points, point-to-plane distance, line–plane and plane–plane intersections, three planes solved by a **matrix (row-reduction) solution** with geometric interpretation (point, no solution, triangular prism).
  - AP-11 has the only **formula sheet** in either folder, a "Vector Formulas" page: components, direction cosines, dot product, work, projection, |a × b| = |a||b|sin θ, parallelogram area.

---

## 3. Test and quiz analysis

| | S3-A U1 | S3-B U2 | S3-C U3 | S3-D U4 | S3-E U5 quiz | S3-F U5 test |
|---|---|---|---|---|---|---|
| Total | 50 | 50 | 50 | 50 | 30 | 50 |
| Questions | 14 (16 parts) | 10 (11 parts) | 11 (18 parts) | 8 | 8 (10 parts) | 7 (~20 parts) |
| Marks per question | 1–5 | 2–7 | 2–5 | 2–10 | 2–5 | 2–15 |
| Calculator | No | No | No | **Yes** | No | **Yes** |
| Pages | 5 | 6 | 5 | 5 | 3 | 5 |

- **Achievement-chart categories (K/U, APP, TIPS, C): none are labelled on any test, in either set.** Marks are shown only as [n] beside each question. Time limits are **never stated**.
- **No formula sheet** appears on any calculus test. The only one is the vectors formula page in AP-11.
- **What earns "communication" credit**, inferred from instructions and deductions:
  - the required layouts (composition-of-functions headings; Leibniz for the differentiation step; Determine/Given/Constants; let statements, diagram and restrictions);
  - proof steps not skipped (the "missing step" comment);
  - exact or rounded answer forms as specified;
  - units in conclusions (½ off for m/s vs m/min);
  - "increasing/decreasing" in the related-rates conclusion;
  - "inadmissible" labels;
  - explicitly saying "none";
  - stating the formula used (distances, Riemann sums);
  - writing "H" for l'Hôpital;
  - stating the theorem used (IVT, squeeze, Rolle, MVT, FTC).
- **Question types by format:**
  - mostly **open-response "differentiate and simplify"** items with prescribed answer forms;
  - **graph-reading** (limits, absolute extrema from a graph, sketch f′ from f, read f′ to get the behaviour of f);
  - **proofs** (quotient rule, (cot x)′);
  - **true/false with justification** (AP);
  - **one multiple-choice item** (AP-1);
  - **set-up-only** optimization and volume questions;
  - **"given f′ and f″" curve-sketching analyses**;
  - multi-part **word problems** (motion, related rates, optimization, exponential models).
- **AP set structure:**
  - Several tests are split into a **Graphing Calculator part and a non-GC part**: AP-1 (5 + 45) and AP-8.
  - **Beyond MCV4U:** IVT proofs; the squeeze theorem; formal one-sided-limit and DNE explanations; the greatest-integer function; slant-asymptote end behaviour by limits; differentiability of piecewise functions; inverse functions and their derivatives; inverse trig functions and their derivatives; Newton's law of cooling; l'Hôpital's rule; Rolle's theorem and the MVT; all of integration (Riemann sums, FTC, u-substitution, areas, disks/washers/shells, average value, MVT for integrals, cross-sections).
  - **Within MCV4U:** trig limits and derivatives, the chain/product/quotient rules, implicit differentiation, related rates, exp/log derivatives, curve sketching.
  - **Ordering note:** the AP course puts trig derivatives inside its Derivatives test (#2), whereas Set 3 puts them in Unit 5.
- **Oddities to be aware of:**
  - AP-2 Q13 is missing h's definition (a printing error).
  - S3-C Q11(a)'s "current value" depends on the year the test was written.
  - AP-7 page 2 is missing.
  - Three AP photos are duplicates.
  - There is no "Calculus #5" test; going by the AP numbering, it was probably optimization.

---

## 4. Prerequisites assumed, and what is outside the Ontario curriculum

**Prerequisites (MHF4U / MCR3U):**
- exponent laws (rational and negative exponents, converting roots);
- factoring: GCF with **fractional or negative exponents**, difference of squares and cubes, quadratics;
- rational expressions and common denominators;
- solving polynomial and quadratic equations (quadratic formula with surds);
- domain and set-builder and interval notation;
- slope and point-slope form, converted to **standard form**;
- similar triangles; Pythagoras; area and volume formulas (sphere, cone, cylinder, prism, box);
- the CAST rule, **special triangles and related acute angles (RAA)**, radian measure;
- the trig identities sin² + cos² = 1, sec, csc and cot;
- log laws and change of base; exponential models;
- sketching parent functions; vertical/horizontal asymptotes and holes of rational functions;
- long division of polynomials;
- for vectors: the sine and cosine laws and bearings (N35°W, S40°W).

**Beyond the Ontario MCV4U curriculum** (all in the AP set): see the "Beyond MCV4U" list in §3. In the regular Set 3 tests, everything is within MCV4U. The arguably "extra" items are the explicit **limit-laws one-step-at-a-time** item and the **quotient-rule proof**; both are standard teacher enrichment, not new topics.

---

## 5. Skills for the practice generator (Units 1–5)

Difficulty scale: 1 = routine … 5 = multi-step or unusual.

| # | Skill | Difficulty | Method to mirror |
|---|---|---|---|
| 1 | Evaluate a limit with limit laws, one law per line | 2–3 | Quotient → sum/difference → constant multiple → power/root, then LL#1 and #2 substitution. |
| 2 | Algebraic limits (factor, conjugate, absolute value one-sided, at ∞) | 2–4 | Factor and cancel; multiply by the conjugate; split |x − a| into a piecewise LHL/RHL with a DNE statement; divide by the highest power of the denominator. |
| 3 | Recognise a difference quotient as f′(a) | 2–3 | Identify f(a) inside the limit, then evaluate f′(a). |
| 4 | Domain of f and f′ (roots, rationals) | 2 | Set-builder notation; f′ excludes the endpoints where the denominator is 0. |
| 5 | Differentiability reasons / from a graph or piecewise function | 2–3 | Check continuity first (3-part test); non-differentiable at discontinuities, cusps, vertical tangents, endpoints. |
| 6 | Power rule with roots and fractions, positive exponents | 1–2 | Rewrite to xⁿ, differentiate, rewrite with positive exponents. |
| 7 | Product / extended product rule, evaluate at a point without expanding | 2–3 | u′vw + uv′w + uvw′, substituting before simplifying. |
| 8 | Quotient rule to a single factored fraction | 2–3 | (top′·bottom − top·bottom′)/bottom²; expand the numerator, collect, factor. |
| 9 | Chain rule, "composition of functions" layout | 2–3 | Let f(x) = outer, g(x) = inner; state f′(x), f′[g(x)], g′(x); h′ = f′[g(x)]·g′(x). |
| 10 | Chain rule with Leibniz notation for the differentiation step (2–4 links) | 3–4 | d(outer)/d(inner) · d(inner)/d(next) · … · d(·)/dx, then simplify. Abstract versions use h, f, g. |
| 11 | Product of powers / power of a quotient, factored form | 3–4 | Factor the **lowest powers** of each base and any numeric GCF; simplify the bracket. |
| 12 | Tangent line in standard form (polynomial, root, ln, trig) | 2–4 | Find f(a) and m = f′(a), point-slope, then Ax + By + C = 0 with integer coefficients. |
| 13 | Points where the tangent is parallel to a given line / horizontal | 2 | Set f′(x) = m and solve; substitute into f for the points. |
| 14 | Prove the quotient rule; prove a trig derivative (cot, sec, csc) | 3 | Quotient rule from f·n = m and the product rule; trig: rewrite as sin/cos, quotient rule, **factor and use the Pythagorean identity explicitly**. |
| 15 | Higher derivatives / nth-derivative pattern | 2–3 | Repeated power rule with positive exponents; for sin/cos, use the period-4 pattern. |
| 16 | Motion: max height, rest, direction, speeding up/slowing down, total distance | 2–4 | v = s′, a = v′; v = 0 for rest and max; sign of v gives direction; compare signs of v and a; total distance sums |Δs| between turning times. |
| 17 | Implicit differentiation (polynomial, power, log/exp, trig) | 3–5 | Leibniz chain on y-terms (d(yⁿ)/dy·dy/dx), product rule on xy-terms, collect dy/dx, factor; use log laws first when helpful; tangent line at a point. |
| 18 | Related rates: sphere, cylinder (fill or constant V), cone (similar triangles), square, Pythagoras (cars, ladders), shadows | 3–5 | DETERMINE/GIVEN/CONSTANTS; primary equation; eliminate a variable via constants or similar triangles before differentiating; product rule when two variables change; V = V_init + (dV/dt)t; reject negative roots; sentence conclusion with units and "increasing/decreasing". |
| 19 | Exp/log derivatives (eˣ, aˣ, ln, log_a), single factored fraction | 2–4 | Log laws before differentiating; aˣ ln a; 1/(x ln a); "natural logs only" conversion. |
| 20 | Exponential growth model: value and rate at a time | 2–3 | Substitute for the value; V′ = V·ln(base)·(exponent coefficient); exact answer with units. |
| 21 | Absolute extrema on a closed interval | 2–3 | f′ = 0, reject critical values outside the interval as inadmissible, **test the endpoints and critical values in f**, conclusion (x exact, y to 1 decimal). |
| 22 | Optimization word problems (box, fencing, cable/path cost or time, cylinder cost, frame) | 3–5 | Let statements, labelled diagram, restriction interval, objective in one variable, critical values, test values, conclusion. Include **set-up-only** variants. |
| 23 | Trig limits sin(kx)/(mx), sin(ax)/sin(bx) | 2–3 | Multiply by k/k so the argument matches; state "as x → 0, kx → 0"; use lim sin θ/θ = 1. |
| 24 | Trig derivatives (sin, cos, tan, sec, products, quotients, nested) | 2–4 | Basic rules; rewrite sec/csc/cot; chain with Leibniz; special triangles for exact values. |
| 25 | First derivative test (intervals, max/min) | 2–4 | f′ = 0 (or given); sign chart with factor signs and arcs, including holes and VAs; points with y to 2 decimals; "state none". |
| 26 | POI test (concavity, POIs) and second derivative test | 2–4 | f″ = 0; ∩/∪ sign chart; POIs. Second derivative test: f″(c) > 0 gives a min; if f″(c) = 0, say "cannot use". Use only the method requested. |
| 27 | Asymptotes and crossing checks (VA, HA, LOA by long division, holes) | 3–4 | Factor to find holes vs VAs; HA from degrees; LOA by long division; set f = asymptote and solve for crossing. |
| 28 | Full curve sketch from given f, f′, f″ | 4–5 | Combine 25–27 with intercepts ("let y = 0", "let x = 0") and label all key points. |
| 29 | Reverse problems (constants for a given POI or extremum; behaviour from a graph of f′) | 3–4 | f″(a) = 0 and f(a) = b, solved simultaneously; read the signs of f′ from a graph to get where f increases and decreases. |

---

*Verification note:* every final answer above was re-derived independently, not copied from the student work. Where the marked student answer differed (S3-A Q9; S3-F Q5; AP-1 Q4f; AP-3 Q4c; AP-4 Q7c, Q8; AP-6 Q4, Q7b; AP-7 Q1; AP-8 Q8c; AP-11 Q13), the corrected value is the one reported.
