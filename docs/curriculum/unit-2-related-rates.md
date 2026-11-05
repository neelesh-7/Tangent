# Unit 2: Related Rates (Drive folder "2. Related Rates")

Source folder: `1SfNwTxdURKIeaWn1MXTeqLD2QhdRJDwe`. Listing it shows exactly 3 files and no subfolders.
These are notes shared with the owner (an MCV 4UI class). Everything below is paraphrased. Problems are described, not copied word for word.

Even though the folder is called "Related Rates", the unit (test title: **"Unit 2 Test – Derivative Applications"**) covers four topics: **second and higher-order derivatives, velocity and acceleration, implicit differentiation, and related rates**.

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Related_Rates_Notes_1.pdf | 1reA9R3XAMR1vdyakWxE_fmAZzVQ8TU3M | 24 | Drive text extraction (garbled: handwriting) **plus every page rendered to PNG and viewed**; key lines re-zoomed at 4x |
| Related_Rates_Notes_2.pdf | 1Fuhvs6tVcKjnoAUMyTh1ZjxI6HzcMq2i | 3 | Text extraction plus all 3 pages viewed as images |
| Related_Rates_Test.pdf | 199ZZIXedSYUykGMnC8O65BlhqKyk7Q1O | 7 | Text extraction plus all 7 pages viewed as images (a graded student copy, 47.5/50, with teacher comments in red) |

Every page (34/34) was viewed as an image. The math below comes from the images, not from the text extraction, which is unreliable. For example, it reads Day 2 Ex 3's slope as "3" when the notes give −2/3, and Day 5 Ex 2's answer as "54" when it is 59.
Local copies: `docs/curriculum/raw/unit-2/*.pdf`.

Format of the notes: typed handouts (Comic Sans style, header "MCV 4UI", "Unit 2 Day N") with handwritten teacher solutions filled in.

---

## 2. Lesson sequence (as presented)

| Day | Heading(s) in notes | Pages |
|---|---|---|
| 1 | Second Derivatives · Higher Order Derivatives · Velocity and Acceleration | N1 p1–5 |
| 2 | Implicit Differentiation | N1 p6–10 |
| 3 | Related Rates – Part I (+ "Types of Questions" ①–④) | N1 p11–15 |
| 4 | Related Rates – Part II (+ "Additional Types of Questions" ⑤–⑦) | N1 p16–19 |
| 5 | Related Rates – Part III (Cartesian sign conventions) | N1 p20–22 |
| 6 | Related Rates – Part IV (similar triangles, cones) | N1 p23–24, N2 p1–2 |
| 7 | Related Rates – Recap (6-step strategy) | N2 p3 |

---

### Day 1a: Second Derivatives

**Goals:** know the notation for the second derivative and what it means.

**Recall (first derivative):**
- Notation: `y'`, `dy/dx`, `f'(x)`, `d[f(x)]/dx`.
- Meaning: the rate of change of y with respect to x, the slope of the tangent to y = f(x), and the instantaneous velocity s'(t) of a position function s(t).

**New (second derivative):**
- Notation: `y''`, `d²y/dx²`, `f''(x)`, `d²[f(x)]/dx²`.
- Meaning: "the derivative of a derivative", "the rate of change of a rate of change", and the instantaneous acceleration s''(t).

**Method:** differentiate once, write the result on its own line, then differentiate again. Rewrite radicals as rational exponents before using the power rule.

**Worked examples**
1. Find d²y/dx² for y = x⁷. dy/dx = 7x⁶, then d²y/dx² = 42x⁵.
2. Find the second derivative of f(x) = 3x² − 5√x. Rewrite as 3x² − 5x^(1/2). f'(x) = 6x − 5/(2√x) = 6x − (5/2)x^(−1/2). f''(x) = 6 + 5/(4x^(3/2)).
3. Find y'' for y = (5x − 3)/(2x). Quotient rule: y' = [5(2x) − 2(5x−3)]/(4x²) = (10x − 10x + 6)/(4x²) = 6/(4x²), boxed as 3/(2x²). Then the **quotient rule again on 6/(4x²)**: y'' = [0(4x²) − 6(8x)]/(16x⁴) = −48x/(16x⁴).
   - **Notes' final answer is −3/x⁴. This is an error: −48x/(16x⁴) = −3/x³.** The method choice also matters. The teacher used the quotient rule a second time instead of rewriting 3/(2x²) = (3/2)x⁻² and using the power rule, which gives −3x⁻³ immediately. Use the correct answer −3/x³.
4. Find f''(2) for f(x) = 2x⁵ − 3x⁴ + 6. f'(x) = 10x⁴ − 12x³. f''(x) = 40x³ − 36x². f''(2) = 40(8) − 36(4) = 320 − 144 = **176**.

### Day 1b: Higher Order Derivatives

- The third derivative is the derivative of the second derivative.
- Notation: `y'''` or `y⁽³⁾`, `f'''(x)` or `f⁽³⁾(x)`, `d³y/dx³` or `d³[f(x)]/dx³`.
- Warning in the notes: the superscript form **"must have brackets!"** (y⁽³⁾ is a derivative, y³ is a power).

**Worked example:** find y''' for y = 3x⁵ − 2x⁴ + 4x. y' = 15x⁴ − 8x³ + 4, y'' = 60x³ − 24x², y''' = **180x² − 48x**.

### Day 1c: Velocity and Acceleration

**Definitions:**
- Velocity is the rate of change of position with respect to time: `v(t) = s'(t)` or `v = ds/dt`.
- Acceleration is the rate of change of velocity with respect to time: `a(t) = v'(t) = s''(t)` or `a = dv/dt = d²s/dt²`. The handout has a typo, ds², which the teacher corrected by hand to dt².

**Worked examples**
1. Given s(t) = 4t³ − ½t² + 2, find velocity and acceleration as functions of time. v(t) = 12t² − t, a(t) = 24t − 1.
2. A ball is hit straight up, with height s(t) = −5t² + 30t + 1 (m, s).
   - a) Velocity at t = 1, 2, 4 s. v(t) = −10t + 30, so v(1) = 20 m/s, v(2) = 10 m/s, v(4) = −10 m/s. The sign change is not commented on.
   - b) Maximum height. **Method: set v(t) = 0** to get t = 3, then evaluate s(3) = −45 + 90 + 1 = 46. Conclusion: "∴ the maximum height is 46 m". There is no first- or second-derivative justification.
   - c) Velocity when caught 1 m above the ground. Set s(t) = 1: 0 = −5t² + 30t = t(−5t + 30), so t = 0 (written as **"inadmissible"**) or t = 6. v(6) = −30 m/s. The concluding sentence keeps the negative sign: "velocity of the ball is −30 m/s".

### Day 2: Implicit Differentiation

**Goals:** tell explicit from implicit equations, and differentiate implicitly as an application of the chain rule.

- **Explicit** means one variable is written directly in terms of the other. Warm-ups: y = 5x³ + 6x gives dy/dx = 15x² + 6. y = (3x² + 7x)¹² gives dy/dx = 12(3x²+7x)¹¹(6x + 7), using the chain rule from Unit 1. s(t) = t⁵ gives ds/dt = 5t⁴.
- **Implicit** means the equation "cannot be written in the form y = f(x only)". Examples given: x² + y² = 100 and 2xy − y³ = 1. Students are prompted to "try to write these as y =".
- "These equations must be differentiated implicitly, which is an application of the chain rule."

**THE CLASS METHOD (Leibniz layout), which the test requires "as demonstrated in class":**
1. Write d/dx of **every term separately**, on both sides: `d(x²)/dx + d(4y²)/dx = d(25)/dx`.
2. For any term containing y, apply the chain rule visibly as **`d(term)/dy · dy/dx`**. For example, `d(4y²)/dy · dy/dx` is labelled "chain rule".
3. For products of x and y, use the product rule with each factor's derivative written in Leibniz form: `d(2x)/dx·(y) + 2x·(d(y)/dx)`, or `d(5x³)/dx·y² + 5x³·d(y²)/dy·dy/dx`.
4. Evaluate the derivatives, so the derivative of a constant is 0.
5. Move all dy/dx terms to the left side and everything else to the right.
6. **Factor out dy/dx** and divide.
7. If a point is given, substitute it **after** solving for dy/dx.

**This differs from the common shortcut** of writing `2y·y'` or `2y(dy/dx)` straight away. The notes and test expect the intermediate `d(·)/dy · dy/dx` line, and Leibniz notation, not y'. Our videos and solutions should show that line.

**Tangent-line template (Ex 1):** ① find m = dy/dx, ② find the slope at the given point, ③ find the equation. Use the slope formula m = (y − y₁)/(x − x₁), cross-multiply, and give the answer in **standard form Ax + By + C = 0**. End with a "∴" sentence.

**Worked examples**
1. Tangent to the ellipse x² + 4y² = 25 at (−3, 2). Differentiating gives 2x + 8y(dy/dx) = 0, so dy/dx = −2x/(8y) = −x/(4y). At (−3, 2), m = 3/8. Then 3/8 = (y − 2)/(x + 3), so 3(x + 3) = 8(y − 2) and 3x + 9 = 8y − 16. Answer: **3x − 8y + 25 = 0**.
2. dy/dx for √x + √y = 5. d(√x)/dx + d(√y)/dy · dy/dx = d(5)/dx gives 1/(2√x) + 1/(2√y)·(dy/dx) = 0. So dy/dx = −2√y/(2√x) = −√y/√x = **−√(y/x)**.
3. Slope of the tangent to 2xy − y³ = 1 at (0, −1). Product rule on 2xy: 2y + 2x(dy/dx) − 3y²(dy/dx) = 0. So dy/dx(2x − 3y²) = −2y and dy/dx = −2y/(2x − 3y²). At (0, −1), the slope is **−2/3**. One intermediate line has a "5y²" slip that should be 3y².
4. dy/dx for 5x³y² + 3y = 7x. 15x²y² + 10x³y(dy/dx) + 3(dy/dx) = 7. Factor: dy/dx(10x³y + 3) = 7 − 15x²y². So **dy/dx = (7 − 15x²y²)/(10x³y + 3)**.

### Day 3: Related Rates – Part I

**Goals:** relate rates of change of linked quantities through time, using the chain rule with t as the independent variable.

**Solution layout used in every example (this is the communication template):**
```
Find: dA/dt  at the instant where r = 4 cm.      (Day 6/test: "Determine: ___ at the instant when ___")
Given: dr/dt = 3 cm/s
A = πr²                                          (primary equation)
dA/dt = d(πr²)/dr · dr/dt                        (chain rule, written in Leibniz form)
      = (2πr) dr/dt
      = (2π(4))(3)                               (substitute ONLY after differentiating)
      = 24π cm²/s
∴ The area increases at a rate of 24π cm²/s.     (concluding sentence with units)
```
Side calculations needed to get the "instant" value (for example "Need r when A = 81π") go in a **right-hand column**, joined by an arrow. Negative roots are explicitly crossed out as **"inadmissible"**.

**Worked examples**
1. Ripples spread in circles, and the radius grows at 3 cm/s.
   - a) Rate of change of area when r = 4 cm. On the first pass the teacher even used the **product rule on π·r²**: `(d(π)/dr·r² + π·d(r²)/dr)·dr/dt`, which reduces to 2πr·dr/dt. Result: 2π(4)(3) = **24π cm²/s ≈ 75.4**. The notes write the units as "cm" and the conclusion drops the π, writing "24 cm²/s". Both are slips. The correct answer is 24π cm²/s.
   - b) Rate when A = 81π cm². Side calculation: 81π = πr², so r = ±9; −9 is inadmissible, so r = 9. dA/dt = 2π(9)(3) = **54π cm²/s**.
   - c) Rate at t = 4 s. Side calculation: since dr/dt = 3 cm/s, r = 12 cm at 4 s. This assumes r = 0 at t = 0, which the notes don't state. dA/dt = 2π(12)(3) = **72π cm²/s**.
2. A spherical balloon deflates at 8 cm³/s. Find dr/dt when r = 12 cm. **Given dV/dt = −8 cm³/s (negative, because it is deflating).** V = (4/3)πr³, so dV/dt = d((4/3)πr³)/dr · dr/dt = 4πr²·dr/dt. Then −8 = 4π(144)·dr/dt = 576π·dr/dt, so dr/dt = **−1/(72π) cm/s**. The conclusion states the magnitude with words: "…deflated at a rate of 1/(72π) cm/s". Strictly, it is the radius that is decreasing at that rate.

**"Types of Questions" summary page:** what you are given and what you must find before substituting.
- ① Circle area A = πr²: given A, find r.
- ② Sphere volume V = (4/3)πr³: given V, find r.
- ③ Square area A = s²: given A, find s. No worked example.
- ④ Sphere surface area A = 4πr²: given SA, find r. No worked example.

### Day 4: Related Rates – Part II

**Worked examples**
1. A balloon fills at 8π cm³/s. Find dr/dt when V = 1372π/3 cm³. Side calculation: 1372π/3 = (4/3)πr³, so r³ = 343 and r = 7. Then 8π = 4π(7)²·dr/dt, so 2 = 49·dr/dt and dr/dt = **2/49 cm/s**.
2. Same balloon. Find dr/dt after 36 s of filling. Side calculation: after 36 s, V = 288π (assumes the balloon starts empty), so 288π = (4/3)πr³, r³ = 216 and r = 6. Then 8π = 4π(36)·dr/dt and dr/dt = **1/18 cm/s**.
3. A cylinder has radius 2 cm and height 4 cm, and water drains from it at 6 cm³/s. How fast does the depth fall when the water is 3 cm deep? Given dV/dt = −6, r = 2, h = 4. **Two solutions are shown:**
   - **Solution #1 (full product rule):** dV/dt = π(d(r²)/dr·dr/dt·h + r²·d(h)/dh·dh/dt). The dr/dt term is 0 because "radius is constant", which leaves πr²·dh/dt. Then −6 = π(2)²·dh/dt, so dh/dt = −6/(4π) = **−3/(2π) cm/s**.
   - **Solution #2 (substitute the constant first):** V = π(2)²h = 4πh, so dV/dt = 4π·dh/dt and you get the same result. Conclusion: "h decreases at 3/(2π) cm/s".
   - Note: the 4 cm height and the 3 cm depth are **distractors**; neither enters the calculation. This is a good generator idea.

**"Additional Types of Questions":**
- ⑤ Rectangle area A = lw: given A and l (or A and w), find the other.
- ⑥ Cylinder volume V = πr²h: given V, **r is constant**, find h.
- ⑦ Prism volume V = lwh: use the **extended product rule**, dV/dt = wh·dl/dt + lh·dw/dt + lw·dh/dt.
- ⑤ and ⑦ have no worked example in the notes.

### Day 5: Related Rates – Part III

"All questions today use the Cartesian coordinate system. **SIGNS ARE CRITICAL!**"
- **Positions:** right of or above the origin is +x/+y; left or below is −x/−y.
- **Rates:** moving right or up gives a positive dx/dt or dy/dt; moving left or down gives a negative one. So south and west are negative.

**Worked examples**
1. A 5 m ladder leans on a wall, and its base slides away at 0.5 m/min. How fast is the top sliding down when the base is 2 m from the wall? (Asked to 3 decimal places.)
   - Diagram: a right triangle with legs x (base to wall) and y (wall height) and hypotenuse c. Full **"let" statements** for x, y and c.
   - Find dy/dt when x = 2 m. Given dx/dt = 0.5 m/min, c = 5.
   - x² + y² = c² = 5². Then d(x²)/dx·dx/dt + d(y²)/dy·dy/dt = d(5²)/dt, which gives 2x·dx/dt + 2y·dy/dt = 0, so y·dy/dt = −x·dx/dt.
   - Side calculation: 4 + y² = 25, so y = ±√21; −√21 is inadmissible.
   - √21·dy/dt = −(2)(0.5), so dy/dt = **−1/√21 m/min**. Conclusion: "sliding down at a rate of 1/√21 m/min".
   - The notes **never give the requested 3-decimal value**. It is about **0.218 m/min** (dy/dt ≈ −0.218).
2. Two cars leave an intersection. One goes south at 40 km/h; the other goes east at 45 km/h but leaves **one hour later**. Find the rate of separation 3 h after the first car leaves.
   - Diagram with N+/S− and E+/W− axes. "Let" statements: x is the eastbound car's position relative to the intersection (km), y is the southbound car's position (km), and c is the distance between the cars (km).
   - Given dx/dt = 45 km/h and **dy/dt = −40 km/h**.
   - Side calculation: x = 45(2) = 90 km (the staggered start), y = −40(3) = −120 km. c = √(90² + (−120)²) = √22500 = ±150; −150 is inadmissible.
   - c² = x² + y², so 2c·dc/dt = 2x·dx/dt + 2y·dy/dt. Then 2(150)dc/dt = 2(90)(45) + 2(−120)(−40), so 150·dc/dt = 4050 + 4800 = 8850 and dc/dt = **59 km/h**.

### Day 6: Related Rates – Part IV (cones and similar triangles)

**Recall: similar triangles.**
- Corresponding sides are in equal ratio, and corresponding angles are equal. Showing either property proves similarity.
- Formal proof style: "In △ABC and △XYZ, ∠A = ∠X (given), ∠B = ∠Y (given), ∴ △ABC ~ △XYZ (AA~), ∴ AB/XY = BC/YZ = AC/XZ".
- Notes: "the order of the letters is important", and the third pair of angles is equal by ASTT (the angle sum of a triangle theorem).
- **Nested triangles** (a small right triangle inside a large one, sharing vertex B): ∠A = ∠EDB (given right angles), ∠B common, so △ABC ~ △DBE (AA~) and AB/DB = BC/BE = AC/DE. The handwritten third line reads "∠C = ∠C", which is a slip; that line isn't needed.

**Worked examples**
1. Water pours at 180 cm³/s into a conical cup whose height is twice its radius. How fast does the level rise at a depth of 20 cm?
   - **Wrong approach shown first on purpose:** the product rule on (1/3)πr²h leaves a dr/dt term, and r "is not constant; r is dependent on h", so "cannot solve like this".
   - **Solution continued:** h = 2r gives r = h/2. V = (1/3)π(h/2)²h = (π/12)h³. dV/dt = (1/12)π(d(h³)/dh·dh/dt) = (π/4)h²·dh/dt. Then 180 = (π/4)(400)·dh/dt = 100π·dh/dt, so dh/dt = **9/(5π) cm/s**.
2. A conical reservoir fills at 3 m³/min. It is 3 m deep with a top diameter of 8 m, so R = 4 m. Find dh/dt when h = 2 m.
   - Diagram: the cone's cross-section drawn as nested right triangles, with a formal AA~ proof. The ratio AB/DB = AC/DE gives 3/h = 4/r, so **r = 4h/3**.
   - Margin note: "don't sub, must derive (not a constant)". You cannot plug in r = 4 because r changes with the water level.
   - V = (1/3)π(4h/3)²h = (16π/27)h³. dV/dt = (16π/27)(3h²·dh/dt) = (16π/9)h²·dh/dt. Then 3 = (16π/9)(4)·dh/dt, so 27 = 64π·dh/dt and dh/dt = **27/(64π) m/min** (about 0.134).
   - **Notes' errors:** the substitution line is written (4/(3h))², which should be (4h/3)², though the next line is right. The conclusion says **"27π/64 m/min", which is wrong. The correct answer is 27/(64π)**.

### Day 7: Related Rates – Recap (the official 6-step strategy)

1. **Identify the primary equation.** The formula bank, which students must memorise:
   - Circle: C = 2πr, A = πr²
   - Sphere: V = (4/3)πr³, SA = 4πr²
   - Cone: V = (1/3)πr²h
   - Cylinder: V = πr²h, SA = 2πr² + 2πrh
   - Pythagorean relationship: x² + y² = c²
2. **What are you asked to find?** dV/dt, dr/dt, dh/dt, etc.
3. **What information are you given?** dV/dt, dr/dt, dh/dt, etc. "Units like cm³/s, m/s, km/h give excellent clues for steps #2 and #3."
4. **Identify what is constant and what is changing.** If a constant's value is known, "you can plug it in anytime."
5. **If there is more than one variable** (for example r and h in a cone), find a relationship using similar triangles. Express one variable in terms of the other, substitute into the primary equation, and "keep the variable that you need".
6. **"NEVER, EVER, EVER substitute a value into the equation for a variable (changing dimension) until AFTER you have taken the derivative!!!"**

---

## 3. Test analysis: "Unit 2 Test – Derivative Applications" (7 pages, /50)

**Instructions:**
- Answer on the paper.
- "Solutions should demonstrate good mathematical form."
- Show work for full marks.
- **NO calculators.**
- **No time limit stated. No formula sheet**, so students recall the volume and area formulas.
- **No K/U, APP, TIPS or C labels.** Marks are shown in brackets in the margin.

| # | Marks | Type | Paraphrased task and method | Answer |
|---|---|---|---|---|
| 1 | [4] | 2nd derivative, product with radical | y'' of (x² + k)√x, final answer with positive exponents. Product rule (or expand first), rational exponents, **combine like terms**, rewrite negative exponents. | For k = 2: y' = (5/2)x^(3/2) + x^(−1/2), y'' = (15/4)x^(1/2) − 1/(2x^(3/2)) |
| 2 | [5] | Velocity sign intervals on a domain | Cubic s(t) on 0 ≤ t ≤ 10: when is v > 0? Find v(t) = 6t² + 6t − 12 = 6(t + 2)(t − 1), so the zeros are t = 1 and t = −2 (inadmissible). **The student lost 1.5 marks:** "Show how you know not t < 1" (a sign chart or test values is required) and "don't forget our domain". | 1 < t ≤ 10 |
| 3 | [4] | Implicit dy/dx | x²y + y²x = constant, **"Use Leibniz notation as demonstrated in class."** Product rule on both terms with d(y²)/dy·dy/dx, collect, factor. | dy/dx = (−2xy − y²)/(x² + 2xy) |
| 4 | [5] | Implicit tangent line | √x + √y = 5 at (9, 4), **standard form**. dy/dx = −√y/√x, so m = −2/3. Slope formula, cross-multiply, rearrange. | 2x + 3y − 30 = 0 |
| 5 | [6] | Implicit 2nd derivative | Circle x² + y² = 4: d²y/dx² **in terms of x and y only**. dy/dx = −x/y = −x·y⁻¹. Product rule with d(y⁻¹)/dy·dy/dx, substitute dy/dx, simplify to −(x² + y²)/y³, then **substitute the original equation** to get −4/y³. Teacher: "Excellent catch!" for the last step. | −4/y³ |
| 6 | [5] | RR circle, time-based | Oil-spill radius grows at 3 m/min: dA/dt after 10 min, exact. Side calculation: r = r_initial + (dr/dt)·t = 0 + 3(10) = 30. | 180π m²/min |
| 7 | [6] | RR cylinder, **constant volume** | Cylinder being flattened with dV/dt = 0. At r = 3 and h = 4, dh/dt = −0.2 = −1/5. Find dr/dt. Product rule: 0 = 2πrh·dr/dt + πr²·dh/dt, so 0 = 24π·dr/dt − (9/5)π. **The student wrote 12π instead of 24π and lost only 0.5** (arithmetic slip, method intact). | **3/40 cm/s** (the student's 3/20 is wrong) |
| 8 | [7] | RR cone, h = diameter | Sand pile with h = d = 2r, so r = h/2. Poured at 2 m³/s: dh/dt when the base diameter is 8 m (so h = 8). V = (π/12)h³, so dV/dt = (π/4)h²·dh/dt and 2 = 16π·dh/dt. | 1/(8π) m/s |
| 9 | [8] | RR Pythagorean, two ships | A starts 5 km west of B and moves east at 5 km/h; B moves south at 6 km/h. Find dc/dt at t = 2 h. **A labelled diagram and "let" statements are required.** Signed positions: x = −5 + 5(2) = 5 (A has crossed B's starting line), y = 0 + (−6)(2) = −12, c = 13 (−13 inadmissible). Then x·dx/dt + y·dy/dt = c·dc/dt, so 25 + 72 = 13·dc/dt. | 97/13 km/h |

**Split:** Q1–5 (24 marks) are derivative skills (2nd derivative, velocity, implicit). Q6–9 (26 marks) are related-rates word problems, and they get harder as you go: circle, then cylinder, then cone, then two moving objects.

**Communication requirements** (printed before Q6, and they are effectively the communication rubric). Each word-problem solution needs:
- "let" statements (as needed) and a diagram (as needed)
- "determine: ___ at the instant ___" (with units)
- "given: ___" (with units)
- an equation
- a full algebraic solution with an **exact answer**
- any additional calculations that were required
- appropriate conclusions (with units)

Q6–Q8 say "Let statements are not necessary". Q9 explicitly requires them plus a labelled diagram.

On the non-word questions, marks were deducted for **not combining like terms** (Q1) and **not justifying sign or ignoring the domain** (Q2).

**Implicit differentiation is taught here** (Day 2) and is worth 15/50 on the test (Q3–5). It includes a **second derivative by implicit differentiation** (Q5), which the notes never demonstrate; the test goes beyond the notes here.

**Standard solving template** (from the notes and test): diagram/let statements → Determine/Find … at the instant … → Given … (signed rates, units) → primary equation → (similar-triangle relation; substitute so one variable remains) → differentiate w.r.t. t in Leibniz form → side calculation for the instantaneous value (reject negative roots as "inadmissible") → substitute → solve → "∴" sentence with units, usually stating the magnitude with "increasing/decreasing".

---

## 4. Prerequisites and curriculum notes

**Assumed from Unit 1 and earlier:**
- Power rule with rational and negative exponents
- **Product rule** (heavy use: implicit xy terms, cylinders, the extended 3-factor product rule)
- **Chain rule in Leibniz form** (implicit differentiation and every related-rates step)
- **Quotient rule**
- Converting radicals to and from exponents; writing final answers with positive exponents
- Factoring quadratics and solving by factoring; zero-product property
- Equation of a line from slope and point; standard form Ax + By + C = 0
- Pythagorean theorem and triples (3-4-5 ×30, 5-12-13)
- **Similar triangles with AA~ proofs and ASTT** (Grade 10)
- Mensuration formulas for circle, sphere, cone, cylinder, prism
- Perfect cubes (r³ = 343, 216)
- Interval or sign testing for inequalities

**Gap for Tangent:** existing videos cover first principles, the power rule and the quotient rule only. **Unit 2 needs product-rule and chain-rule videos first.**

**Beyond the Ontario curriculum:**
- **Implicit differentiation and related rates are, as far as I know, not among the 2007 Ontario MCV4U expectations.** They belonged to the old MCB4U course and are still taught in many enriched sections. The course code here, "MCV 4UI", suggests an enriched or "I" section. Check this against the curriculum document before labelling them on the site.
- Second derivatives and velocity/acceleration **are** core MCV4U topics.
- The implicit second derivative (test Q5) is the most advanced item.

---

## 5. Skills for the practice generator

Difficulty: 1 = routine, 5 = test-hardest. **Mirror the class layout:** Leibniz chain-rule step shown, Find/Given header, side calculation, "inadmissible" root rejection, "∴" sentence, exact answers, no calculator.

| Skill id | Difficulty | Problem type | Method to mirror |
|---|---|---|---|
| `second-deriv-poly` | 1–2 | d²y/dx², f''(a) for polynomials | Differentiate twice; evaluate at a. |
| `second-deriv-radical` | 2–3 | Polynomial plus or times √x (test Q1) | Convert to rational exponents, product rule or expand, **combine like terms**, final answer with positive exponents. |
| `second-deriv-quotient` | 2–3 | (ax + b)/(cx) type | Quotient rule, simplify, differentiate again. Accept power-rule rewriting. Answer pattern: −k/x³. |
| `third-deriv` | 1 | y''' of a polynomial | Three successive derivatives; notation y⁽³⁾ with brackets. |
| `vel-acc-functions` | 1 | v(t), a(t) from cubic or quadratic s(t) | v = s', a = v' = s''. |
| `projectile-quadratic` | 2–3 | s = −5t² + bt + c: v at given times, max height, velocity at a given height | Max height: set v = 0 and evaluate s. Given height: set s = c, factor, reject t = 0 as inadmissible, evaluate v (keep the sign). |
| `velocity-sign-interval` | 3 | When is v > 0 (or < 0) on a closed domain? | Factor v(t), find zeros, reject those outside the domain, **sign chart or test values**, give the interval within the domain (e.g. 1 < t ≤ 10). |
| `implicit-dydx` | 2–4 | Sums and products (x²y, y²x, xy, x³y²), radicals √x + √y | Leibniz layout: d(term)/dx, y-terms as d(·)/dy·dy/dx, product rule, collect, factor dy/dx, divide. |
| `implicit-slope-point` | 2–3 | Slope at a point on the curve | Solve dy/dx generally, then substitute. Choose points that satisfy the curve. |
| `implicit-tangent` | 3 | Tangent line in standard form (ellipse, radical curve) | 3 steps: m = dy/dx, slope at the point, slope formula → Ax + By + C = 0. |
| `implicit-second-deriv` | 4–5 | d²y/dx² for x² + y² = r² (test Q5) | dy/dx = −x·y⁻¹; product rule with d(y⁻¹)/dy·dy/dx; substitute dy/dx; **use the original equation** to simplify to −r²/y³. |
| `rr-circle-area` | 2 | dA/dt given dr/dt at a given r, a given A, or a given time | dA/dt = d(πr²)/dr·dr/dt; side calculation for r (r = √(A/π), or r = (dr/dt)·t from 0). |
| `rr-sphere-volume` | 2–3 | dr/dt from dV/dt at a given r, V or time; inflating or deflating | 4πr²·dr/dt. Deflating means dV/dt < 0. V values chosen as (4/3)πr³ with integer r (e.g. 1372π/3 → r = 7; 288π → r = 6). |
| `rr-square-or-sphere-SA` | 2 | Square A = s², sphere SA = 4πr² | Same chain-rule pattern (types ③④; no notes example, so keep it simple). |
| `rr-cylinder-const-radius` | 2–3 | Draining or filling tank with fixed r | Either the product rule with dr/dt = 0 or substitute r first (both shown). Include distractor dimensions. |
| `rr-cylinder-const-volume` | 4 | Flattened cylinder, dV/dt = 0 (test Q7) | Full product rule 0 = 2πrh·dr/dt + πr²·dh/dt; signed dh/dt; exact fraction. |
| `rr-rectangle-prism` | 3–4 | A = lw, V = lwh with several changing dimensions | Product rule or extended product rule (types ⑤⑦). |
| `rr-ladder` | 3 | Ladder sliding (Pythagorean, constant hypotenuse) | Let statements and diagram; 2x·dx/dt + 2y·dy/dt = 0; side calculation for the other leg (reject the negative); sign convention; answer may be a surd (−1/√21). |
| `rr-two-objects` | 4–5 | Perpendicular motion, staggered starts, or one object crossing the other's start line (test Q9) | Cartesian signs (south/west negative); signed positions x = x₀ + (dx/dt)t; c from Pythagoras (reject −c); x·dx/dt + y·dy/dt = c·dc/dt. Use triples (90-120-150, 5-12-13). |
| `rr-cone-proportional` | 3–4 | Cone with h = k·r or h = diameter (cup, sand pile) | Express r in terms of h, so V = (π/(3k²))h³, then differentiate. Answers like 9/(5π), 1/(8π). |
| `rr-cone-similar-triangles` | 4–5 | Conical tank with given depth and top diameter | AA~ proof on nested triangles, r = (R/H)h, "don't sub r: not constant", V = c·h³, answer like 27/(64π). |

**Generator conventions to enforce:**
- Exact answers (π, surds).
- Rates for shrinking or draining quantities are negative in the work and stated as magnitudes in the conclusion.
- Units are squared or cubed correctly in conclusions.
- Distractor data is allowed (as in the Day 4 cylinder).
- Answer checks: the notes contain several slips (−3/x⁴ for −3/x³; 24 for 24π; 27π/64 for 27/(64π)), so generated keys should be computed, not copied.
