# Extra Calc Tests, Set 2: Unit 1–5 tests (MCV4U)

Source: Drive "Extra Calc Tests" → "CALC TESTS SET 2" (`1Q0xAfG3QNNP4uN8dG2-J5IKoKjSU3WzU`). The material is paraphrased. Questions are described by type, structure and number pattern; prompts are not copied word for word.

**What this folder is:** 26 phone photos of one student's **marked** copies of the five unit tests (Units 1–5). Each test is out of 50. The folder has **no lesson notes**. Every "worked example" below is a test question with the student's solution, as the teacher marked it. I checked every answer in Python (sympy). Where the student made an error and the teacher still accepted it, or missed it, I mark it **[error]** and give the correct value. A practice generator must use the corrected value.

These look like the same test papers as the ones in the main unit folders. The Unit 2 and Unit 4 questions match `unit-2-related-rates.md` and `unit-4-optimization.md` (oil spill, sand pile, ships, rumour, 534 cm³ box, cottage). This set is a second student's copy, so it gives a second sample of what the teacher accepts and deducts.

---

## 1. Files read

The folder listing returned 26 JPEG files, with no subfolders and no next page. All 26 were downloaded and decoded to `docs/curriculum/raw/extra-set-2/`. **I viewed every photo as an image.** Rotated photos were turned upright, and dense regions were cropped and zoomed: sign lines, graphs, mark circles and any line that looked like an error. `read_file_content` (OCR) was tried on the first photo only. Its text was partial and garbled (handwriting), so I relied on the images.

| # | File | Drive id | Test / page | How read |
|---|---|---|---|---|
| 1 | IMG_20240205_193958.jpg | 1hakGKjoCM9M09PJAR0tg2LPrD-jPBOrO | Unit 1, p1/5 | image (+ zoom of the graph); OCR cross-check |
| 2 | IMG_20240205_194010_edit_323379793662634.jpg | 163snYWXupDC-5OU-ZfRfTwtRDtxES7N_ | Unit 1, p2/5 | image, rotated 90°, halves |
| 3 | IMG_20240205_194016.jpg | 1gtI4SKVf_LRLZKSqrW6jsRMVt8A3NCw_ | Unit 1, p3/5 | image, rotated, halves |
| 4 | IMG_20240205_194056.jpg | 1cYaBzUBgE3aLt8NyuXUB1FPDdVrLXJDd | Unit 1, p4/5 | image (+ zoom of Q10a) |
| 5 | IMG_20240205_194105.jpg | 1quFdlpMu6Hvp9rzki0-Drj2CJjUY2r6W | Unit 1, p5/5 | image |
| 6 | IMG_20240205_194317.jpg | 1RQpRBS_Spravc3_AclJe9SeVMc8ln88T | Unit 2, p1/7 | image (+ zooms of Q1 and the pencil note) |
| 7 | IMG_20240205_194330.jpg | 198djhzd7LBLxN6nwq0iz-kGcbAl4Rkv_ | Unit 2, p2/7 | image |
| 8 | IMG_20240205_194334.jpg | 1pWhQQHcObhrEKkUQoVyKvZLaaXr5H9Hd | Unit 2, p3/7 | image |
| 9 | IMG_20240205_194342.jpg | 1Hsk6MOqPSz5wYUu-XqF-TLgu-Wc8_cvr | Unit 2, p4/7 | image |
| 10 | IMG_20240205_194346.jpg | 17bX7I98Zv-fDqKgim4Bd4kDI7VDUXQsW | Unit 2, p5/7 | image |
| 11 | IMG_20240205_194355.jpg | 1WwgNzz1VWWh-gbe-LDyzFE1Y0ToMxayb | Unit 2, p6/7 | image |
| 12 | IMG_20240205_194358.jpg | 1vQGWAWGZDFbNDfl9sdn8OU_7ChL9dem7 | Unit 2, p7/7 | image |
| 13 | IMG_20240205_194801.jpg | 1OWYGehkTh0d5zHNTd1EwF6srr-ZtxDz4 | Unit 3, p1/4 | image |
| 14 | IMG_20240205_194820.jpg | 1-HmC0uVtol0jDoT2vI-XFHoGU8pF-nQJ | Unit 3, p2/4 | image, rotated 270°, thirds |
| 15 | IMG_20240205_194827.jpg | 1hslnzotS21VXZRER9lmk3xA0K6bcGBAo | Unit 3, p3/4 | image, rotated, halves |
| 16 | IMG_20240205_194836.jpg | 1daowj78mdeKLPgRuejKnjk9S_T5ckyxl | Unit 3, p4/4 | image, rotated, thirds |
| 17 | IMG_20240205_195003.jpg | 1Tj7wx9fkug5aPjNED2yabz9SNHLB2OQu | Unit 4, p1/6 | image |
| 18 | IMG_20240205_195010.jpg | 18JwRX-XVEyuUSmoT0Vgw4qYLUmTytvRV | Unit 4, p2/6 | image |
| 19 | IMG_20240205_195015.jpg | 1OWteLXuaW8DDmn16V5stK_tiqGw84MbV | Unit 4, p3/6 | image |
| 20 | IMG_20240205_195022.jpg | 128aTQm6hdgPiq0JU2l7y3DCX2fMMqjO5 | Unit 4, p4/6 | image |
| 21 | IMG_20240205_195029.jpg | 14N20B6yPT0rCJmqKW-pfjkaF0x_0e9Mu | Unit 4, p5/6 | image |
| 22 | IMG_20240205_195036.jpg | 1XaZmWHbEfXxa2cvyK377vEvK6P4Q7Vwk | Unit 4, p6/6 | image |
| 23 | IMG_20240205_195125.jpg | 1n9rCCS4uqaKe0VSmMSEJBOly3jeW8eLB | Unit 5, p1/4 | image (+ zoom of the sign line) |
| 24 | IMG_20240205_195133.jpg | 1NmJIPuhVq-UDxdsXPLVdep5-DI3E4TGt | Unit 5, p2/4 | image (+ zooms of Q3 and Q4) |
| 25 | IMG_20240205_195140.jpg | 1dEd32PvIZfXYOkVnZKQrQoohchBs8sdv | Unit 5, p3/4 | image (+ zooms of the f'' graph, the work and the sketch) |
| 26 | IMG_20240205_195148.jpg | 12c4LtAabOTQtCfoqfXbMjGxj9fjLDQfp | Unit 5, p4/4 | image |

**Grouping into tests** (by header and the "Page n of m" footer):

| Test | Photos | Pages | Score on this copy |
|---|---|---|---|
| Unit 1 Test, "Derivatives" | 1–5 | 5 | 48½ / 50 |
| Unit 2 Test, "Derivative Applications" | 6–12 | 7 | 47½ / 50 |
| Unit 3 Test, "Derivatives of Exponential and Logarithmic Functions" | 13–16 | 4 | 50 / 50 |
| Unit 4 Test, "Optimization" | 17–22 | 6 | 49 / 50 |
| Unit 5 Test, "Curve Sketching" | 23–26 | 4 | 47 / 50 (46 crossed out) |

Every page was read. Pencil stars on some questions (U1 Q10–11, U2 Q1, U3 Q5c/Q6/Q9) are the student's own marks; one says "double check later – me". These are not teacher annotations.

---

## 2. Unit-by-unit content: rules, notation, method and worked examples

There are no lesson notes, so the "lessons" below are the units as the tests present them, in test order. The test wording says "as demonstrated in class" in many places. Those phrases, together with the teacher's deductions, show which classroom methods are required. Worked examples are all the test questions, in order.

### Unit 1: Derivatives (limits, first principles, power, product, quotient and chain rules)

**Learning goals (implied):** evaluate limits with limit laws; explain differentiability from a graph; state domains; differentiate from first principles; use the basic rules (power, constant, sum), product, quotient and chain rules in function and Leibniz notation; find tangent lines and horizontal tangents; prove the quotient rule.

**Rules and notation used:**
- First principles: **f'(x) = lim h→0 [f(x+h) − f(x)] / h**. The question asks students to "include the formula used".
- Power rule: d/dx xⁿ = n xⁿ⁻¹. Constant: d/dx c = 0 (the student wrote "constant" next to g(x) = −4√19).
- Product rule (function notation): (fg)' = f·g' + g·f'. Written as "first × derivative of second + second × derivative of first", e.g. 2x²(½(x+4)^(−1/2)·(1)) + (x+4)^(1/2)(4x).
- Quotient rule (the order used everywhere): **[bottom·(top)' − top·(bottom)'] / (bottom)²**. As stated in U1 Q13: if a(x) = b(x)/c(x), then a'(x) = [b'(x)c(x) − b(x)c'(x)] / [c(x)]².
- **Chain rule, "composite functions" format (required):** f(x) = g(h(x)). Write g(x) = …, g'(x) = …, h(x) = …, h'(x) = … explicitly, then f'(x) = g'(h(x))·h'(x). **The teacher took 1 of 3 marks off when the student skipped the g/h/g'/h' lines** (U1 Q6). The red-ink correction wrote the four blanks "g(x)= __ g'(x)= __ h(x)= __ h'(x)= __".
- **Chain rule, Leibniz format (required):** dy/dx = [d(inner)ⁿ / d(inner)] · [d(inner)/dx]. The inner expression is written out in full, not replaced by u. Example: d(5x³+3x−7)³⁰/d(5x³+3x−7) · d(5x³+3x−7)/dx.
- Generalized chain on abstract functions: y = f([h(2x+3)]⁵) gives y' = f'([h(2x+3)]⁵)·5[h(2x+3)]⁴·h'(2x+3)·2.
- Tangent line: slope m = f'(a). Point (a, f(a)). Then **m = (y − y₁)/(x − x₁)** is cross-multiplied into **standard form Ax + By + C = 0**. This slope-formula rearrangement is used in place of y − y₁ = m(x − x₁); it is the same line.
- Horizontal tangent: "m = 0", so set f'(x) = 0 and factor.
- Domain in set-builder notation: D = {x | x ≥ 3, x ∈ ℝ}.
- Final-answer conventions: **positive exponents**, **simplified**, **factored form** when asked, **exact** answers, and a "∴" concluding statement.

**Warnings shown by the marking:**
- U1 Q2 differentiability: half a mark was lost. The student said "single tangent line, no discontinuities" and called the corner a "cusp". Proper terminology is expected: at a **corner** the left-hand and right-hand slopes differ, so the derivative does not exist.
- "Do NOT rewrite the original function before differentiating" (U1 Q10a) means the product rule is mandatory; expanding first is not allowed.
- "Use the variables and function names given in the question. You may not replace them" (U1 Q13 proof).

**Worked examples (U1 test):**

1. **Limit laws** [4]. lim x→1 of (2x+7)(x³−3). Split with the product law into lim(2x+7)·lim(x³−3). Use the sum/difference law: (lim 2x + lim 7)(lim x³ − lim 3). Use the constant-multiple and power laws: (2·lim x + lim 7)((lim x)³ − lim 3). Substitute: (2(1)+7)((1)³−3) = (9)(−2) = **−18**. Each law must visibly appear as its own line; naming the laws is not required.
2. **Differentiability from a graph** [2]. The graph is a V: y = 2|x+1| − 2, with its vertex at (−1, −2). At x = −2 the graph is a straight line of slope −2, so the derivative exists. At x = −1 there is a corner: the left slope is −2 and the right slope is +2, so the limit of the difference quotient does not exist. The student wrote "cusp, more than one tangent line" and scored 1½/2.
3. **Domains** [2]. f(x) = 4√(x−3) has domain {x | x ≥ 3, x ∈ ℝ}. g(x) = −3/(2√(x+9)) has domain {x | x > −9, x ∈ ℝ}; the student noted the denominator "can't be 0".
4. **First principles** [4]. f(x) = 1/(x−5). Write lim h→0 [1/(x+h−5) − 1/(x−5)]/h. Combine over the common denominator (x+h−5)(x−5) to get numerator (x−5) − (x+h−5) = −h. That gives −h/[h(x+h−5)(x−5)], which simplifies to −1/[(x+h−5)(x−5)]. Let h → 0: **−1/(x−5)²**. The student checked it in the margin with the power and chain rules on (x−5)⁻¹.
5. **Basic rules, positive exponents** [5]:
   - (a) 16x^(−5/4) gives 16(−5/4)x^(−9/4) = **−20/x^(9/4)**.
   - (b) −4√19 gives **0** (a constant).
   - (c) ∛(x⁸) − 5/x⁴. Rewrite as x^(8/3) − 5x⁻⁴, so y' = (8/3)x^(5/3) + 20x⁻⁵ = **(8x^(20/3) + 60)/(3x⁵)**.
6. **Chain rule, composite format, factored** [3]. (3x²−5x+4)^(3/4) gives (3/4)(3x²−5x+4)^(−1/4)(6x−5) = **3(6x−5) / [4(3x²−5x+4)^(1/4)]**. The g/h lines are required; 2/3 without them.
7. **Tangent line, standard form** [5]. f(x) = 2x²√(x+4) at x = −3. Product rule: f'(x) = x²/√(x+4) + 4x√(x+4). Then f'(−3) = 9/1 + (−12)(1) = −3 and f(−3) = 18. From −3 = (y−18)/(x+3): −3x − 9 = y − 18, so **3x + y − 9 = 0**.
8. **Chain rule, Leibniz** [3]. (5x³+3x−7)³⁰ gives 30(5x³+3x−7)²⁹(15x²+3) = **90(5x³+3x−7)²⁹(5x²+1)**. The common factor 3 is taken out of the last bracket ("factor").
9. **Horizontal tangents** [3]. f(x) = ¼x⁴ − ⅓x³ − 6x². f'(x) = x³ − x² − 12x = x(x+3)(x−4) = 0, so **x = −3, 0, 4**.
10. **Product/quotient without rewriting** [4+4]:
    - (a) (x⁻¹ − 2x)(3x⁻³ + 10). The product rule gives (x⁻¹−2x)(−9x⁻⁴) + (3x⁻³+10)(−x⁻²−2) = −12x⁻⁵ + 12x⁻³ − 10x⁻² − 20 = **−12/x⁵ + 12/x³ − 10/x² − 20**, or −2(6/x⁵ − 6/x³ + 5/x² + 10). **[error]** The student's factored line ends "−10" inside the bracket (it should be +10); the teacher did not catch it.
    - (b) ((3x+1)/(2x−1))⁴, factored. Chain then quotient: 4((3x+1)/(2x−1))³ · [(2x−1)(3) − (3x+1)(2)]/(2x−1)². The bracket simplifies to −5/(2x−1)², giving **−20(3x+1)³/(2x−1)⁵**.
11. **Abstract chain rule** [3]. y = f([h(2x+3)]⁵) gives **y' = f'([h(2x+3)]⁵)·10[h(2x+3)]⁴·h'(2x+3)**. The prompt mentions f, g and h, but g does not appear.
12. **Reasoning** [3]. f(x) = x·g(x) with g continuous at 0; show f'(0) = g(0). The student used the product rule: f'(x) = x g'(x) + g(x), so f'(0) = 0·g'(0) + g(0) = g(0). Full marks. *Note:* this assumes g is differentiable, which the question does not give. The rigorous argument is first principles: f'(0) = lim h→0 [h·g(h) − 0]/h = lim g(h) = g(0), by continuity. The site should teach the first-principles version and say the product-rule shortcut needs g'(0) to exist.
13. **Prove the quotient rule** [5], using the given names a, b, c. From a(x) = b(x)/c(x), write **a(x)c(x) = b(x)**. Differentiate both sides with the product rule: a'(x)c(x) + a(x)c'(x) = b'(x). Solve: a'(x) = [b'(x) − a(x)c'(x)]/c(x) = b'(x)/c(x) − a(x)c'(x)/c(x). Substitute a = b/c to get b'(x)/c(x) − b(x)c'(x)/[c(x)]². Use the common denominator [c(x)]²: **a'(x) = [b'(x)c(x) − b(x)c'(x)]/[c(x)]²**. *This method differs from the two common alternatives,* first principles and writing b·c⁻¹ with the product and chain rules. It uses a "cross-multiply, then product rule" proof.

### Unit 2: Derivative applications (higher derivatives, motion, implicit differentiation, related rates)

**Learning goals (implied):** second derivatives; velocity from position and the intervals where it is positive; implicit differentiation (first and second derivatives) in Leibniz notation; tangent lines to implicit curves; related-rates word problems.

**Rules and notation used:**
- d²y/dx² notation, with the product rule written Leibniz-style: dy/dx = (x²+2)·d(√x)/dx + √x·d(x²+2)/dx.
- v(t) = s'(t). "Let v(t) = velocity of the particle."
- Implicit differentiation, Leibniz layout: write d(term)/dx for every term. For a y-term, use **d(y⁵)/dy · dy/dx**. A product such as x²y becomes x²·dy/dx + y·d(x²)/dx. Collect the dy/dx terms on one side, factor, and divide.
- Second derivative implicitly: apply the quotient rule to dy/dx = −x/y. Substitute dy/dx back in and simplify to "x and y only".
- **Related-rates layout (communication requirements printed on the test):** "let" statements as needed; diagram as needed; "determine: ___ at the instant ___" (units); "given: ___" (units); an equation; a full algebraic solution with an exact answer; any additional calculations; a conclusion with units. The student writes **FIND: … / GIVEN: …**, then the formula, differentiates with respect to t, writes "sub given values", solves, and ends with a "∴" sentence. Decreasing rates are negative (dh/dt = −0.2 cm/s). Constant volume means dV/dt = 0.
- Side calculations for quantities given through time: r = (3 m/min)(10 min) = 30 m. For the ships, use signed positions: x = −5 + 5·2 = 5 and y = 0 + (−6)·2 = −12.
- Square roots: write c = ±√…, then state "(−13 is inadmissible)".

**Warnings shown by the marking:**
- Velocity-positive question: 1 mark was lost with a red "how?". The student said v = 0 at t = 1 but did not show how, and did not deal with t = −2. A pencil correction note on the page shows the expected method: **solve v(t) > 0**, i.e. 6(t²+t−2) > 0, factor, and **sketch the parabola** to read off the sign; then intersect with 0 ≤ t ≤ 10.
- U2 Q7 was marked "Simplify": the final rate was left as 1.8π/24.

**Worked examples (U2 test):**

1. **Second derivative** [4]. y = (x²+2)√x, positive exponents. The student used the product rule, then the quotient rule on (x²+2)/(2x^(1/2)), and got lost ("continued on scrap"); 3½/4. Correct: y = x^(5/2) + 2x^(1/2), so y' = (5/2)x^(3/2) + x^(−1/2) and y'' = (15/4)x^(1/2) − ½x^(−3/2) = **(15x² − 2)/(4x^(3/2))**. **[error]** The student's final line, 4x^(1/2) − 1/(4x), is wrong.
2. **When velocity is positive** [5]. s(t) = 2t³ + 3t² − 12t on 0 ≤ t ≤ 10. v(t) = 6t² + 6t − 12 = 6(t+2)(t−1). The student tested v(2) = 24 m/s (+) and v(0.5) = −7.5 m/s (−). Answer: **1 < t ≤ 10**. 4/5 because the method to the zero was not justified (see warning above).
3. **Implicit dy/dx** [4]. x²y + y²x = −5. Differentiating gives x²·dy/dx + 2xy + y² + 2xy·dy/dx = 0. Then (x²+2xy) dy/dx = −2xy − y², so **dy/dx = −y(2x+y) / [x(x+2y)]**.
4. **Tangent to an implicit curve** [5]. √x + √y = 5 at (9, 4). ½x^(−1/2) + ½y^(−1/2)·dy/dx = 0, so dy/dx = −√y/√x and m = −2/3. **[error]** The student cross-multiplied with the wrong sign and got 2x − 3y − 6 = 0; the teacher circled it but gave 4½/5. Correct: −2(x − 9) = 3(y − 4), so **2x + 3y − 30 = 0**.
5. **Implicit second derivative** [6]. x² + y² = 4. dy/dx = −x/y. Then d²y/dx² = [y·d(−x)/dx − (−x)·dy/dx]/y² = (−y + x(−x/y))/y² = **(−y² − x²)/y³**. Using the original equation this equals −4/y³, but the question asked for x and y only.
6. **RR: circle area** [5]. dr/dt = 3 m/min; find dA/dt at t = 10 min. r = 30. dA/dt = 2πr·dr/dt = **180π m²/min**.
7. **RR: cylinder of constant volume** [6]. r = 3, h = 4, dh/dt = −0.2 cm/s; find dr/dt. From V = πr²h: 0 = π(r²·dh/dt + 2rh·dr/dt). **[error]** The student dropped π from the second term and got 1.8π/24; the teacher gave 5½/6 and only wrote "Simplify". Correct: 0 = 9(−0.2) + 24·dr/dt, so **dr/dt = 3/40 cm/s** (increasing).
8. **RR: cone with h = diameter** [7]. dV/dt = 2 m³/s; find dh/dt when the diameter is 8 m. h = 2r, so r = h/2 and V = (1/3)π(h/2)²h = (π/12)h³. Then dV/dt = (π/4)h²·dh/dt, and 2 = (π/4)(64)·dh/dt gives **dh/dt = 1/(8π) m/s**. The diagram shows similar triangles.
9. **RR: two ships, Pythagoras** [8]. A labelled diagram and "let" statements are required. x² + y² = c², so x·dx/dt + y·dy/dt = c·dc/dt, with dx/dt = +5 and dy/dt = −6. At t = 2: x = 5, y = −12, c = 13. Then 25 + 72 = 13·dc/dt, so **dc/dt = 97/13 km/h** (increasing).

### Unit 3: Derivatives of exponential and logarithmic functions

**Rules and notation used:**
- Log evaluation without differentiating: ln 1 = 0, ln e = 1, log laws (ln(ab) = ln a + ln b, ln aᵏ = k ln a). The margin note "y = ln x ⇔ eʸ = x".
- d/dx eᵘ = eᵘ·u'. d/dx bᵘ = bᵘ·ln b·u'. d/dx ln u = u'/u. **d/dx log_b u = u' / (u ln b)**.
- Composite format again: let g(x) = 11ˣ, g'(x) = 11ˣ ln 11, f(x) = 3x − 1, f'(x) = 3, h(x) = g(f(x)), so h'(x) = g'(f(x))·f'(x). The letters follow the question.
- Leibniz chain format for logs: dy/dx = d(log₅(…))/d(…) · d(…)/dx.
- **Change of base** to "natural logarithms only": log₅(6x) = ln(6x)/ln 5.
- Solving ln x = k: "log_e x = k, so eᵏ = x".
- Answer formats: single fraction, factored form, exact values (e⁵ etc.).

**Worked examples (U3 test, 50/50):**

1. **Evaluate** [3]. ln(1)⁵ was treated as 5 ln 1 = **0**. ln(e√e) = ln e + ln √e = 1 + ½ = **3/2**.
2. **Differentiate** [2+2]:
   - −5e^(x²) gives **−10x e^(x²)**.
   - ln(πx) gives (1/(πx))·π = **1/x**.
   - log₅(x³−3) gives **3x² / [(x³−3) ln 5]**.
   - 6^(3x−4) gives **3 ln 6 · 6^(3x−4)**.
3. **Composite format** [3]. 11^(3x−1) gives **3·11^(3x−1)·ln 11**.
4. **Leibniz, factored** [3]. log₅(3x²+2x−7) gives (6x+2)/[(3x²+2x−7) ln 5] = **2(3x+1)/[(3x²+2x−7) ln 5]**.
5. **Differentiate, simplified**:
   - (a) [3] (x + ln x)⁸ gives 8(x + ln x)⁷(1 + 1/x) = **8(x + ln x)⁷(x+1)/x**.
   - (b) [4] ln((3x+2)/(2x−1)), single factored fraction. The chain rule was applied directly, without splitting with log laws. 1/((3x+2)/(2x−1)) · [(2x−1)(3) − (3x+2)(2)]/(2x−1)² = (2x−1)/(3x+2) · (−7)/(2x−1)² = **−7 / [(3x+2)(2x−1)]**. A common alternative, ln(3x+2) − ln(2x−1), gives the same result.
   - (c) [4] 5ˣ log₅(6x), natural logs only, factored. The product rule gives 5ˣ·(1/(6x ln 5))·6 + log₅(6x)·5ˣ ln 5. Change base: log₅(6x)·ln 5 = ln(6x). Result: **5ˣ[1 + x ln 5 · ln(6x)] / (x ln 5)**.
6. **Second derivative, factored** [5]. g(x) = e^(4x)(5−2x). g' = e^(4x)(18−8x) = 2e^(4x)(9−4x). g'' = 2e^(4x)(−4) + (9−4x)(8e^(4x)) = 8e^(4x)(8−4x) = **32e^(4x)(2−x)**.
7. **Implicit with exponentials** [5]. 3ˣ + 2ʸ = y⁵. 3ˣ ln 3 + 2ʸ ln 2·dy/dx = 5y⁴·dy/dx, so **dy/dx = 3ˣ ln 3 / (5y⁴ − 2ʸ ln 2)**.
8. **Tangent, standard form** [5]. f(x) = eˣ/(x²+1) at x = 2. The quotient rule gives eˣ(x−1)²/(x²+1)². Then m = e²/25 and f(2) = e²/5. From e²/25 = (y − e²/5)/(x − 2): **e²x − 25y + 3e² = 0**.
9. **Skydiver velocity** [3]. s(t) = 160(t/4 − 1 + e^(−t/4)), so v(t) = 40(1 − e^(−t/4)). Then v(20) = 40 − 40/e⁵ = **40(e⁵ − 1)/e⁵ m/s**. The student noted the sign convention "(falling/+)".
10. **Horizontal tangents** [6]. y = x(ln x)³. The product and chain rules (Leibniz) give y' = 3(ln x)² + (ln x)³ = (ln x)²(3 + ln x) = 0. So ln x = 0, giving x = 1, or ln x = −3, giving x = e⁻³. Points: **(1, 0) and (e⁻³, −27e⁻³)**.
11. **Show y'' = k²y** [2]. y = Ae^(kx) + Be^(−kx). y' = Ake^(kx) − Bke^(−kx). **y'' = Ak²e^(kx) + Bk²e^(−kx) = k²y**. **[error]** The student wrote "− Bk²e^(−kx)" and still concluded k²y; the teacher accepted it.

### Unit 4: Optimization

**Rules and method:**
- Absolute extrema on a closed interval: find f', set f'(x) = 0, solve, reject critical numbers outside the interval ("inadmissible"). Evaluate f at the endpoints and the admissible critical numbers ("test points") and pick the largest and smallest.
- Rate of change in context: compute P'(a), round as told, and **interpret with units** (%/h).
- **Full-solution checklist (printed on the test for Q3–Q5):** appropriate "let" statements; a clearly labelled diagram; necessary restrictions; the equation to be maximized or minimized; critical number(s); test the necessary values; an appropriate conclusion; "an optimization style solution".
- **Set-up-only checklist (Q6–Q8):** let statements, diagram, restrictions, and the equation in **one variable, expanded and simplified**. Then **STOP: do not differentiate or solve.**
- Restrictions are built from "each length > 0", e.g. w > 0 and (100 − 5w)/6 > 0, giving w ∈ (0, 20). Quadratic restrictions are solved by sketching a parabola: r² < 75 gives −√75 < r < √75, so r ∈ (0, √75).
- **Testing method:** even on open intervals, the student evaluates the function at the interval ends and at the critical number. For example A(0) = 0, A(10) ≈ 333.3, A(20) = 0. When an end is unbounded or the function is undefined there (C(0) is undefined), they test **one value on each side** of the critical number, e.g. C(1) and C(7) around ∛267. They compare **function values**, not derivative signs.
- The final answer is converted back to what was asked, e.g. "land 2.4 km from the cottage" rather than x = 1.6.
- Calculators were permitted on this test; answers were rounded to 1 decimal place when asked.
- Habit seen: the student used the quotient rule to differentiate expressions with constant denominators, e.g. (400w − 20w²)/6. It is correct but wasteful; the site can teach "pull out the constant".

**Worked examples (U4 test):**

1. **Closed interval** [4]. f(x) = 27x − x³ on [−5, 2]. f' = 27 − 3x² = 0 gives x = ±3; 3 is inadmissible. f(−5) = −10, f(−3) = −54, f(2) = 46. **Absolute max 46 at x = 2; absolute min −54 at x = −3.**
2. **Rumour model** [4]. P(t) = 70/(1 + 3e^(−0.2t)). The quotient rule gives P'(t) = 42e^(−0.2t)/(1 + 3e^(−0.2t))², so **P'(2) ≈ 3.1**. At 2 hours, the percent of people passing the rumour on is increasing at about **3.1% per hour**. ½ mark was lost for missing units; the teacher added "%/hr".
3. **Fencing: two equal pens plus one pen twice as long** [8]. The diagram shows a top pen of length 2l and two bottom pens of length l, all of width w. Fencing: 5w + 6l = 100, so l = (100 − 5w)/6. A = (2l)(2w) = 4lw = (400w − 20w²)/6. A' = (200 − 20w)/3 = 0 gives w = 10, with w ∈ (0, 20). Then A(10) ≈ 333.3 m² and l = 50/6 ≈ 8.3. **Width 10 m, length 8.3 m** (each small pen).
4. **Box cost** [9]. Square base, closed, V = 534 cm³; sides cost 4¢/cm² and the top and bottom cost 8¢/cm². C = 8(2x²) + 4(4xh) and h = 534/x², so C(x) = 16x² + 8544/x. C' = 32x − 8544/x² = 0 gives x³ = 267, x = ∛267 ≈ 6.4. Domain x ∈ (0, ∞). Test C(1) = 8560, C(∛267) ≈ 1990.3, C(7) ≈ 2004.6. h ≈ 12.9. **6.4 cm × 6.4 cm × 12.9 cm.**
5. **Boat then run** [9]. 2 km offshore, cottage 4 km along the shore, sail 5 km/h, run 8 km/h. T(x) = √(4 + x²)/5 + (4 − x)/8 with x ∈ [0, 4]. T' = x/(5√(4 + x²)) − 1/8 = 0 gives 8x = 5√(4 + x²), 64x² = 25(4 + x²), x² = 100/39, x ≈ 1.60 (the negative root is inadmissible). T(0) = 0.9 h, T(1.60) ≈ 0.81 h, T(4) ≈ 0.89 h. **Land 2.4 km from the cottage.**
6. **Set-up: open box from an 80 × 30 sheet** [5]. With cut size x: V(x) = (80 − 2x)(30 − 2x)x = **4x³ − 220x² + 2400x**, x ∈ (0, 15).
7. **Set-up: cylinder with SA = 150π** [6]. h = (75 − r²)/r, so **V(r) = 75πr − πr³**, r ∈ (0, √75).
8. **Set-up: 4 m wire cut into a square and a rectangle with l = 3w** [5]. 4x + 8w = 4, so w = (1 − x)/2. A = x² + 3w². **[error]** The student squared (1 − x)/2 with a denominator of 2 and wrote A = (5x² − 6x + 3)/2; the teacher wrote "ok" and gave 4½/5. Correct: **A(x) = (7x² − 6x + 3)/4**, x ∈ (0, 1). *Teaching note:* A is concave up, so the only critical number, x = 3/7, is a minimum. The maximum sum of areas is at an endpoint (all wire to the square, A → 1), which an open interval excludes. If a generator ever asks for the solution of this item, say so.

### Unit 5: Curve sketching

**Rules and method ("as demonstrated in class"):**
- Start with the domain: "f(x) is defined for x ∈ ℝ", or x ≠ −2, 2 so that "f(−2), f(2) DNE". Then intercepts: "for x-int, let y = 0; for y-int, let x = 0". Then VA, HA and LOA, writing "none" when one does not exist.
- **First-derivative sign line:** factor f'. Mark the critical numbers on a number line. In each interval, write the **sign of each factor** in order (e.g. "− − +"), then draw an arrow (↘ or ↗) above it. Label the critical numbers "local min" or "local max", and mark asymptotes on the line. Finally compute f(c) for the coordinates.
- Intervals of increase or decrease are written in interval notation joined with ∪, excluding the critical numbers and asymptotes.
- **Second-derivative sign line:** set f'' = 0 to get "POI candidate(s)". Show factor signs per interval with cup symbols (∪ for concave up, ∩ for concave down). Label the POI and compute f(c).
- **Second derivative test:** f''(c) > 0 means concave up, so a local min; f''(c) < 0 means concave down, so a local max. The test said marks would *not* be awarded for another method.
- Rational functions: factor the numerator and denominator. A common factor means a **hole**: compute its y-value from the reduced function and state "x ≠ 1". The remaining denominator zeros are VAs. HA comes from comparing degrees ("degree 1 / degree 2", so y = 0). LOA comes from **long division** when the numerator degree is one more than the denominator degree.
- Reading f'' from its graph: f'' < 0 means f is concave down.
- Polynomials not on a closed interval: an even-degree polynomial can have an absolute max or min; an odd-degree one has neither.
- The sketch is on a provided grid with all key features labelled: extrema, POI, intercepts and asymptote equations.

**Worked examples (U5 test):**

1. f(x) = −x⁵ + 5x⁴ − 5x³.
   - (a) [6] f' = −5x⁴ + 20x³ − 15x² = −5x²(x − 3)(x − 1), with critical numbers 0, 1, 3. Signs: (−∞, 0) −, (0, 1) −, (1, 3) +, (3, ∞) −. **Local min (1, −1), local max (3, 27).** x = 0 is not an extremum.
   - (b) [2] Decreasing on **(−∞, 0) ∪ (0, 1) ∪ (3, ∞)**; increasing on (1, 3).
2. **Debate** [2]. One sketch supports "a polynomial not on a closed interval has an absolute max": a downward parabola. The other supports "it has neither": a cubic.
3. **Second derivative test** [5]. f(x) = x⁴ + 4x³ + 5. **[error, scored 4/5 anyway]** The student factored f' = 4x³ + 12x² as 4x²(x² + 1), took x = ±1 from x² + 1 = 0, and used f'' = 12x² + 12 to list three "local mins". Correct: f' = 4x²(x + 3), so x = 0 or −3. f'' = 12x² + 24x. f''(−3) = 36 > 0, so concave up and **a local min at (−3, −22)**. f''(0) = 0, so the test is inconclusive at x = 0; it is not an extremum.
4. **Asymptotes and hole** [6]. f(x) = (2x − 5)(x + 3)(x − 1)/(x² − 5x + 4) = (2x − 5)(x + 3)/(x − 4) for x ≠ 1. VA x = 4; HA none. Division gives 2x² + x − 15 = (x − 4)(2x + 9) + 21, so **LOA y = 2x + 9**. **[error]** The student gave the hole as (1, 0); correct **(1, 4)**, from (2 − 5)(4)/(−3). 5½/6.
5. **Circle the asymptote types** [3]:
   - −3x(x − 2)(x + 2)/[(x + 1)(x − 5)(2x + 3)] has degree 3 over degree 3: **VA and HA** (y = −3/2).
   - (2x² + 34x + 144)/(x + 8) = 2(x + 8)(x + 9)/(x + 8): **no asymptotes**, hole at x = −8.
   - 4(x + 2)⁴/[(3x − 5)²(x + 7)] has degree 4 over degree 3: **VA and LOA**.
6. **Concavity from the graph of f''** [2]. The graph is a downward parabola with zeros at −3 and 1. f is concave down on **(−∞, −3) ∪ (1, ∞)**, where f'' < 0.
7. **Full sketch of a cubic** [12]. f(x) = −4x³ + 18x² + 3; the x-intercept ≈ 4.54 and the y-intercept 3 are given. No asymptotes. f' = −12x(x − 3), so **local min (0, 3), local max (3, 57)**. Increasing on (0, 3); decreasing on (−∞, 0) ∪ (3, ∞). f'' = −24x + 36 = 0 gives **x = 3/2, POI (3/2, 30)**. Concave up on (−∞, 3/2), concave down on (3/2, ∞). **[error]** The student wrote x = −3/2 and the POI (−3/2, 57); it happens that f(−3/2) = 57. The teacher redrew the POI at about (1.5, 30) on the grid and gave 11/12.
8. **Full sketch of a rational function** [12]. f(x) = x/[(x + 2)(x − 2)], with f' = −(x² + 4)/[(x + 2)²(x − 2)²] and f'' = 2x(x² + 12)/[(x + 2)³(x − 2)³] **given**. The only intercept is (0, 0). VA x = ±2; HA y = 0; LOA none. f' = 0 has no real solution, so f is always decreasing on (−∞, −2) ∪ (−2, 2) ∪ (2, ∞) with no extrema. f'' = 0 at x = 0, so the **POI is (0, 0)**. Concave up on (−2, 0) ∪ (2, ∞); concave down on (−∞, −2) ∪ (0, 2). Sketched with asymptotes labelled. 11½/12.

---

## 3. Test and quiz analysis

**Common format (all five):** the title "Unit n Test" with a subtitle, "MCV 4UI" in the header, and a Name line. All are out of **50**. Marks per question are in brackets in the margin. Unit 4 also has a circled per-question total (/4, /4, /8, /9, /9, /5, /6, /5). **No achievement-chart categories (K/U, APP, TIPS, COMM) are labelled**, and **no time limit is stated**. **No formula sheet** is included: students must know A = πr², V = πr²h, SA = 2πr² + 2πrh, V = ⅓πr²h and the box formulas. Standing instructions: answer in the space provided; "solutions should demonstrate good mathematical form"; show work for full marks; state **exact** answers.

| Test | Pages | Calculator | Qs (parts) | Marks per question | Topics |
|---|---|---|---|---|---|
| U1 Derivatives | 5 | **No** | 13 (17 parts) | 4, 2, 2, 4, 5, 3, 5, 3, 3, 4+4, 3, 3, 5 | limit laws, differentiability, domain, first principles, power/product/quotient/chain rules (composite and Leibniz formats), tangent, horizontal tangent, abstract chain rule, reasoning, quotient-rule proof |
| U2 Derivative Applications | 7 | **No** | 9 | 4, 5, 4, 5, 6, 5, 6, 7, 8 | second derivative, velocity sign, implicit dy/dx, implicit tangent, implicit d²y/dx², related rates (circle, cylinder, cone, ships) |
| U3 Exp & Log Derivatives | 4 | **No** | 11 (17 parts) | 3, 4, 3, 3, 3+4+4, 5, 5, 5, 3, 6, 2 | log evaluation, eᵘ/bᵘ/ln/log_b derivatives, composite format, Leibniz, product/quotient with logs, change of base, second derivative, implicit with exponentials, tangent, motion, horizontal tangents, "show that" |
| U4 Optimization | 6 | **Yes** | 8 | 4, 4, 8, 9, 9, 5, 6, 5 | closed-interval extrema, rate interpretation, 3 full optimizations (fencing, box cost, boat/run), 3 set-ups only (open box, cylinder, wire) |
| U5 Curve Sketching | 4 | **Yes** | 8 (10 parts) | 6+2, 2, 5, 6, 3, 2, 12, 12 | local extrema with sign line, intervals, conceptual sketches, second derivative test, asymptotes and holes, asymptote-type table, concavity from the f'' graph, 2 full sketches (cubic, rational) |

**Question types, by verb, with the expected method:**
- *"Apply the limit laws"*: one line per law; naming is not needed.
- *"Explain why differentiable / not differentiable"*: words and terminology (corner/cusp, left- and right-hand slopes, tangent).
- *"State the domain"*: set-builder notation.
- *"From first principles … include the formula"*: write the lim h→0 definition, a common denominator, cancel h, then let h → 0.
- *"Using the basic rules / Do NOT rewrite before differentiating / using composite functions / using Leibniz notation, as demonstrated in class"*: the method is dictated; marks are lost for any other format.
- *"Tangent line in standard form"*: f'(a), f(a), the slope formula, then Ax + By + C = 0 with a "∴" sentence.
- *"Horizontal tangent"*: m = 0, factor f', and give points (x, y) if "points" are asked.
- *"Determine when velocity is positive"*: v = s', solve the inequality (factor and sketch), respect the domain.
- *Implicit differentiation*: the Leibniz layout; second derivative "in terms of x and y only".
- *Related rates*: the GIVEN/FIND layout, units, exact answer, conclusion.
- *"Show that / Prove / Explain how you know"*: chain of equalities ending in the target, using the question's names.
- *Optimization, full solution*: the 8-item checklist. *Set-up only*: STOP after the simplified one-variable equation plus restrictions.
- *Curve sketching*: domain, intercepts, asymptotes, f' sign line, f'' sign line, coordinates, labelled sketch on the given grid.
- *Table/circle items*: asymptote types by degree comparison and factor cancellation.

**What earns or loses communication-type marks** (from the deductions and the printed checklists):
- A missing method step that was asked for: the composite g/h definitions (−1); justification for the sign of v(t) ("how?", −1); a sketched or factored inequality.
- Missing or wrong units in an interpretation (−½); an unsimplified final answer ("Simplify").
- Terminology ("cusp" vs "corner", −½).
- Concluding "∴" statements with units on every applied question. "Let" statements are explicitly *not required* on some items: U2 Q6–8 and U4 Q3.
- Labelled diagrams; restrictions; stating that negative roots are "inadmissible".

**Marking leniency (important for our generators):** the teacher accepted several wrong final answers with "ok" and small deductions: U1 Q10a, U2 Q4, U2 Q7, U3 Q11, U4 Q8, U5 Q3, U5 Q4 and U5 Q7. Marking weights the method and layout heavily. **Do not copy any student final answer from these photos into an answer key; use the corrected values above.**

---

## 4. Prerequisites assumed, and content beyond the Ontario expectations

**Prerequisites (Grade 11/12 functions, MCR3U/MHF4U):**
- Factoring: GCF, trinomials, difference of squares, cubic by GCF.
- Exponent laws with negative and rational exponents; radicals ↔ powers.
- Rational expressions: common denominators, complex fractions.
- Solving polynomial and rational inequalities by sketching or sign analysis.
- Interval and set-builder notation.
- Equations of lines: slope, point-slope, standard form.
- Log laws, ln/e, change of base, converting between log and exponential form.
- Polynomial long division.
- Degree comparison for horizontal asymptotes; holes vs VAs.
- Pythagorean theorem; similar triangles.
- Area, volume and surface-area formulas: circle, cylinder, cone, rectangular box.
- d = st (so t = d/s).
- Rounding vs exact answers.

**Beyond, or not explicit in, the Ontario MCV4U (2007) expectations, though commonly taught:**
- Formal limit laws applied one by one (U1 Q1).
- A proof of the quotient rule (U1 Q13); the quotient rule itself is not an explicit expectation.
- An abstract chain rule with nested function names (U1 Q11).
- Implicit differentiation, including implicit second derivatives and implicit curves with exponentials (U2 Q3–5, U3 Q7).
- **Related rates** (U2 Q6–9).
- Derivatives of log_b and ln functions; the curriculum emphasizes eˣ and bˣ.
- Rational-function curve sketching with VAs, holes and **linear oblique asymptotes** (U5 Q4, Q5, Q8); the MCV4U sketching expectations centre on polynomials.
- The f(x) = x·g(x) continuity argument (U1 Q12).

---

## 5. Skills a practice generator needs (difficulty 1 = routine to 5 = hardest)

| Skill id | Problem type | Difficulty | Method to mirror (exactly) |
|---|---|---|---|
| limit-laws | lim x→a of a product or quotient of polynomials | 1–2 | One line per law (product, sum/difference, constant multiple, power), then substitute |
| differentiability-graph | Explain where f is or is not differentiable (corner, cusp, vertical tangent, discontinuity) | 2 | Name the feature; compare left and right slopes; say whether the derivative exists |
| domain-setbuilder | Domain of a·√(x − b) or c/√(x + d) | 1 | {x \| x ≥ b, x ∈ ℝ}; strict inequality when the root is in a denominator |
| first-principles | f'(x) of 1/(x − a), x², √x and similar | 2–3 | Write the lim h→0 definition; combine fractions; factor and cancel h; let h → 0 |
| power-rule-pos-exp | Rational/negative powers, roots, constants | 1–2 | Rewrite roots as powers; differentiate; final answer with positive exponents (single fraction if combined) |
| chain-composite | (polynomial)^(p/q), b^(linear), etc. | 2–3 | **Write g(x), g'(x), h(x), h'(x) explicitly**, then f' = g'(h(x))·h'(x); factored answer |
| chain-leibniz | (polynomial)ⁿ, log_b(polynomial) | 2–3 | dy/dx = d(inner)ⁿ/d(inner) · d(inner)/dx with the inner written out; factor out constants |
| product-no-rewrite | (x⁻¹ − 2x)(3x⁻³ + 10) type | 2–3 | first·(second)' + second·(first)'; expand; collect; positive exponents |
| quotient-chain | ((ax + b)/(cx + d))ⁿ, eˣ/(x² + 1) | 3 | Chain outside; quotient rule [bottom·top' − top·bottom']/bottom²; factored answer |
| abstract-chain | y = f([h(ax + b)]ⁿ) | 3–4 | Peel from the outside in: f'(…)·n[h(…)]ⁿ⁻¹·h'(…)·a |
| tangent-standard-form | Tangent to an explicit or implicit curve at a point | 2–3 | m = f'(a); y₁ = f(a); m = (y − y₁)/(x − x₁); Ax + By + C = 0; "∴" sentence |
| horizontal-tangent | Points where f'(x) = 0 (polynomial, x(ln x)ⁿ) | 2–3 | "m = 0"; factor f'; solve each factor (ln x = k means eᵏ = x); give (x, y) points |
| quotient-rule-proof | Prove via a·c = b | 3 | Cross-multiply, product rule, isolate a', substitute a = b/c, common denominator; use the given names |
| reasoning-product | f = x·g(x), show f'(0) = g(0) | 4 | Prefer first principles with continuity; note the product-rule version needs g differentiable |
| second-derivative | y'' of a product with roots, or e^(kx)·(linear) | 2–3 | Simplify y' (factor) before differentiating again; factored, positive exponents |
| velocity-sign | When v(t) > 0 or < 0 for a cubic s(t) on [0, T] | 2–3 | v = s'; factor; **solve the inequality with a sketch or sign line**; reject roots outside the domain; interval answer |
| implicit-dydx | Products like x²y, y²x; √x + √y; bˣ + bʸ = yⁿ | 2–4 | Leibniz term by term (d(yⁿ)/dy · dy/dx); collect; factor; divide |
| implicit-second | d²y/dx² for a circle or similar | 3–4 | Quotient rule on dy/dx; substitute dy/dx; simplify to x and y only |
| rr-circle / rr-cylinder / rr-cone / rr-pythag | Related rates | 2–5 | GIVEN/FIND (at the instant …); side calculations (r = rate·t, signed positions); formula; reduce variables with similar triangles if needed; d/dt; sub; solve; units; "∴" |
| log-evaluate | ln 1ᵏ, ln(e·ⁿ√e), etc. | 1 | Log laws, ln e = 1, ln 1 = 0; no calculus |
| exp-log-derivs | eᵘ, bᵘ, ln u, log_b u, products with logs | 2–3 | d/dx log_b u = u'/(u ln b); bᵘ ln b·u'; change of base to ln when asked; factored |
| show-that-ode | y = Ae^(kx) + Be^(−kx), so y'' = k²y | 2 | Differentiate twice; factor k²; recognise y |
| abs-extrema-closed | Cubic on [a, b] | 2 | f' = 0; reject outside values (inadmissible); evaluate the endpoints and critical numbers; state the max and min with x-values |
| rate-interpret | Logistic/exponential model P'(a) | 2–3 | Quotient rule; evaluate; round; **interpret with units** |
| opt-full | Fencing with dividers, box cost, boat/run | 3–5 | Let, diagram, constraint, one-variable equation, restrictions, f' = 0, test values (ends, or one value each side), back-substitute, conclusion in the asked quantity |
| opt-setup-only | Open box from a sheet, cylinder with fixed SA, wire cut in two | 2–3 | Let, diagram, restrictions (all lengths > 0; sketch for quadratics), expanded one-variable equation; **stop** |
| sign-line-extrema | Local max/min of polynomials, increasing/decreasing intervals | 2–3 | Domain line; factor f'; critical numbers; **per-factor signs in each interval** plus arrows; f(c); interval notation with ∪ |
| second-deriv-test | Classify the critical points of a quartic or cubic | 2–3 | f''(c) > 0 means concave up (min); < 0 means max; = 0 means inconclusive (say so) |
| asymptotes-holes | Rational f: VA, HA, LOA, hole | 3 | Factor; cancel means a hole (find y from the reduced form); degree comparison; long division for the LOA |
| asymptote-type-table | Classify asymptote types for 3 functions | 2 | Degree comparison plus a cancellation check |
| concavity-from-f''-graph | Read concavity from a graph of f'' | 1–2 | f'' < 0 means concave down; give intervals |
| full-sketch | Cubic, or a rational function with f' and f'' given | 4–5 | Domain, intercepts, asymptotes, f' sign line, f'' sign line ("POI candidate"), coordinates, labelled grid sketch |
