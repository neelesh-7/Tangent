# Unit 4: Optimization (MCV4U)

Source folder: Drive "4. Optimization" (`10X5n7fM9V1obhm5YqPujIx8Mse8WEdra`). Material is paraphrased. Questions are described, not copied.

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Optimization_Notes.pdf | 1pIn65WW925VbdcahOYqdOKMMiSSFUEc- | 12 | `read_file_content` text was garbled (handwriting). Downloaded, rendered every page at 170 dpi with contrast/gamma enhancement (half-page crops), plus 300 dpi zooms of the graph, margin notes and ambiguous lines. **Viewed as images: all 12 pages.** |
| Optimization_Test.pdf | 1Kzzt2Ua-DIQFHamw2p_K8jw0Td4jwQiU | 6 | Same: text garbled, so downloaded and **viewed as images: all 6 pages**, with 300 dpi zooms of the Q3 diagram and the mark circles. |

The folder listing returned only these two files (no subfolders, no next page).
Local copies are in `docs/curriculum/raw/unit-4/` (PDFs, plus page renders in `img/`).

**What the files are:** the notes are printed teacher handouts (header "MCV 4UI", "Unit 4 Day N") that a student filled in by hand. Every worked solution in them is the student's in-class copy of the teacher's method. The test is that same student's marked test, scored **49.5/50**. No blank answer key exists, so the "solutions" in section 3 are the student's work as the teacher marked it, with my corrections where needed.

I checked every number below in Python. Where the notes contain an arithmetic slip, I flag it as **[slip]** and give the correct value.

---

## 2. Lesson sequence (as the notes present it)

The unit runs over five days. Worksheet examples are numbered continuously from 1 to 8 across Days 2–5.

### Day 1: "Absolute Maximum/Minimum Values on an Interval"

**Learning goals (implied):** tell local extrema from absolute extrema; find critical numbers; find the absolute max/min of a function on a closed interval.

**Definitions (printed handout, notation as given):**
- **Local maximum:** f has a local max value f(c) at x = c if f(c) > f(x) when x is close to c, *on both sides of c*.
- **Local minimum:** the same with f(c) < f(x).
- **Absolute maximum / minimum:** f(c) > f(x) (or f(c) < f(x)) *for all x in the domain of f*.
- Student margin sketches: a "hill" at (c, f(c)), meaning "f(c ± 1) is less than f(c)", and a "valley", meaning "f(c ± 1) is greater than f(c)". These are informal neighbour checks.
- **A local min/max occurs when f'(x) = 0 or f'(x) does not exist.** The student annotated "does not exist" with **"cusp"**.
- **Critical number (critical value):** c in the domain of f with f'(c) = 0 or f'(c) undefined. **(c, f(c)) is the critical point.**
- **An absolute max/min occurs at a critical value or an endpoint.**
- **To find critical values:** set f'(x) = 0 and solve for x.
- **To find absolute max/min:** evaluate the function at each critical value and at each endpoint, then pick the largest and smallest.

Notation throughout: f(x), f'(x), interval notation such as x ∈ [−1, 5]. No Leibniz dy/dx and no limits appear in this unit.

**Worked example 0: identify from a graph.** The graph shows a cubic on [−1, 5], with grid squares of 5 units on the y-axis. It starts near 15 at x = −1, has a local min near (0, 4), a local and absolute max near (3, 31), then falls to about −21 at the right endpoint x = 5. The student labelled the peak "local + absolute max" and the right endpoint "absolute min", and filled in: local min value 4, local max value 30, absolute min value −19, absolute max value 30.
- The plotted curve is exactly f(x) = −2x³ + 9x² + 4 from Example 1a: f(−1) = 15, f(0) = 4, f(1) = 11, f(2) = 24, f(3) = 31, f(4) = 20, f(5) = −21. The blanks hold eyeballed values. The exact values are local max **31** and absolute min **−21**.
- Teaching point: **the absolute minimum is at an endpoint, not at the turning point.**

**Worked example 1a.** Find the absolute max/min of a cubic (−2x³ + 9x² + 4) on [−1, 5].
1. f'(x) = −6x² + 18x
2. 0 = −6x(x − 3), so −6x = 0 gives x = 0, and x − 3 = 0 gives x = 3. "∴ critical values are 0, 3".
3. Evaluate the original function at the endpoints and critical values, listed in x order: f(−1) = 15 **[slip: the notes compute −2 + 9 + 4 = 11; it should be +2 + 9 + 4 = 15]**, f(0) = 4, f(3) = 31, f(5) = −21.
4. Conclusion: "∴ the absolute maximum is 31 at x = 3" and "∴ the absolute minimum is −21 at x = 5".

**Worked example 1b.** Find the absolute max/min of a quartic (2x⁴ − 4x² + 4) on [−2, 0.5].
1. f'(x) = 8x³ − 8x, so 0 = 8x(x² − 1), giving x = 0 or x = ±1.
2. **x = 1 is "not in interval, inadmissible"**, so the critical values are −1 and 0.
3. f(−2) = 20, f(−1) = 2, f(0) = 4, f(½) = 2(1/16) − 4(1/4) + 4 = 1/8 + 3 = **25/8**. The endpoint is evaluated exactly as a fraction.
4. Absolute max 20 when x = −2; absolute min 2 when x = −1.

Method notes: the notes use the **closed-interval method only**. There is no first-derivative sign chart and no second-derivative test. Critical values outside the interval are struck out with the word "inadmissible".

---

### Day 2: "Steps to Solving Optimization Problems" and "Worksheet Examples: Maximizing Area"

**The 8-step template (printed, verbatim structure):**
1. **Draw a diagram.** Clearly label the variables and the known information.
2. **Define the variables used.** Include units.
3. **Write the primary equation.** This is the equation to be maximized/minimized; use function notation.
4. **State restrictions** on the variable.
5. **Differentiate** the primary equation.
6. **Find the critical values** by setting the derivative equal to zero.
7. **Test critical values and end points.** Substitute them into the *primary* equation to find the max/min.
8. **Conclude.** "The maximum/minimum is ___ when x = ___." Include units.

**How the work is laid out in every example:**
- "let" statements come first, one per line, with units, e.g. "let w be the width of the field".
- The diagram sits to the right of the let statements.
- The **constraint (secondary) equation** is written next and solved for the *other* variable, e.g. l = 800 − 2w.
- Then "→ maximize area", the general formula (A = lw), the substitution, and finally the primary function in function notation, A(w) = …, expanded.
- A separate **"Restrictions"** block requires every dimension > 0. Each inequality is solved step by step and the results are combined into an interval, w ∈ (0, 400).
  - Margin tip: **"negatives flip inequality."**
- Derivative, then "0 = …", then solve.
- The function is evaluated at both endpoints of the restriction interval and at the critical value. **The endpoints are evaluated even though the interval is open**, e.g. A(0) = 0 and A(400) = 0. This is the house style.
- The secondary variable is back-substituted, followed by a "∴" sentence that answers the question asked (dimensions, not just x).

> **Method difference to mirror:** most textbooks justify the optimum on an open interval with the first- or second-derivative test. These notes instead plug the boundary values of the restriction interval into the function, treating it as closed. Generators and solutions must do the same.

**Worked example 1: river fence.** A farmer has 800 m of fencing for a rectangular field. One side lies along a river and needs no fence. Find the dimensions that maximize the area.
- Let w = width (the two sides perpendicular to the river) and l = length (parallel to it). The diagram labels the river side.
- Constraint: 2w + l = 800, so l = 800 − 2w.
- A = lw = (800 − 2w)w, so A(w) = 800w − 2w².
- Restrictions: w > 0 and l > 0, so 800 − 2w > 0, giving 400 > w. Therefore w ∈ (0, 400).
- A'(w) = 800 − 4w; 0 = 800 − 4w, so w = 200.
- A(0) = 0, A(200) = (800 − 400)(200) = **80 000 m²** **[slip: the notes write 8000]**, A(400) = 0.
- l = 800 − 400 = 400.
- ∴ The field should be 400 m (along the river) by 200 m.

**Worked example 2: grid of pens** (the notes credit McGraw-Hill Ryerson *Calculus & Advanced Functions*, p. 382). There are 12 identical pens in a 2 × 6 grid and 100 m of fencing. Find each pen's dimensions for maximum total area, as an **exact** answer.
- Let w = width of one pen (6 across) and l = length of each pen (2 stacked).
- Fence count: 3 horizontal runs of 6w = 18w, and 7 vertical runs of 2l = 14l. So 18w + 14l = 100, giving l = 50/7 − (9/7)w.
- A = 12lw = 12(50/7 − 9w/7)w = (12/7)(50w − 9w²).
- Restrictions: w > 0 and l > 0, so 50 − 9w > 0, giving w ∈ (0, 50/9).
- A'(w) = (12/7)(50 − 18w) = 0, so w = 25/9.
- A(0) = 0, A(25/9) = 12(25/7)(25/9) = **2500/21**, A(50/9) = 0.
- l = 50/7 − 25/7 = 25/7.
- ∴ Each pen is **25/9 m by 25/7 m**. The answer stays as exact fractions, and the constant factor 12/7 is kept outside throughout.

---

### Day 3: "Solving Optimization Problems: Max Volume/Min Surface Area"

**Worked example 3: open-top box from a sheet.** Cut equal squares from the corners of a 60 cm × 30 cm sheet and fold up the sides. Find the dimensions of maximum volume, as an **exact** answer.
- Let x = box height (cm), l = base length, w = base width. The diagram shows the cut corners labelled x.
- l = 60 − 2x and w = 30 − 2x. V = lwh, so V(x) = (60 − 2x)(30 − 2x)x = 1800x − 180x² + 4x³, fully expanded.
- Restrictions: x > 0, l > 0 and w > 0 give x < 30 and x < 15. Therefore **x ∈ (0, 15)**, the tighter bound.
- V'(x) = 1800 − 360x + 12x² = 12(150 − 30x + x²) = 0, so x² − 30x + 150 = 0.
- **Quadratic formula:** x = (30 ± √300)/2 = (30 ± 10√3)/2 = 15 ± 5√3 ≈ 6.3 or 23.7. **23.7 (15 + 5√3) is inadmissible.**
- V(0) = 0, V(15 − 5√3) ≈ 5196.2 (exactly 3000√3), V(15) = 0.
- l = 60 − 2(15 − 5√3) = 30 + 10√3 and w = 30 − 2(15 − 5√3) = 10√3.
- ∴ The dimensions are **(30 + 10√3) cm × 10√3 cm × (15 − 5√3) cm**.

**Worked example 4: closed can, minimum material, with marketing constraints.** The volume is 1000 cm³. The height must be at least 4 cm and the diameter at least 6 cm. Answer to 1 decimal place.
- Let r = radius and h = height.
- V = πr²h = 1000, so h = 1000/(πr²).
- Minimize A = 2πrh + 2πr² = 2000πr/(πr²) + 2πr², so **A(r) = 2000/r + 2πr²**.
- Restrictions: h ≥ 4 and r ≥ 3. From h ≥ 4: 1000/(πr²) ≥ 4, so 250/π ≥ r², giving −√(250/π) ≤ r ≤ √(250/π). Therefore **r ∈ [3, √(250/π)]**, a *closed* interval because the constraints are "at least".
- A'(r) = −2000/r² + 4πr = 0, so 2000 = 4πr³, r³ = 500/π, and r = ∛(500/π) ≈ 5.4 cm.
- A(3) ≈ 723.2, A(5.4) ≈ 553.6, A(8.92) ≈ 724.2.
- h ≈ 10.8 cm.
- ∴ Minimum tin: radius ≈ 5.4 cm and height ≈ 10.8 cm. The notes write "5.4 cm × 10.8 cm", meaning r × h, so in practice the height equals the diameter.

---

### Day 4: "Solving Optimization Problems: Involving Exponential Functions"

**Printed note:** *If the restrictions are x ∈ (0, +∞), you need to select values for x to test/act as endpoints.* The example under it ("From Day 3 homework #2…") was left **blank**, so it has no worked solution. The test (Q4) shows how this is done: P(0) is undefined, so check P(1); P(+∞) is undefined, so check P(100).

**Worked example 5: investment.** $1000 is invested at 5% compounded annually (margin note: A = P(1 + i)^t).
- (a) A(t) = 1000(1.05)^t.
- (b) A'(t) = 1000(1.05)^t (ln 1.05).
- (c) Over 8 years: 0 = 1000(1.05)^t (ln 1.05) requires (1.05)^t = 0, which has **"no solution (no critical values)"**. With t ∈ [0, 8]: A(0) = 1000 and A(8) ≈ 1477.46.
- ∴ (i) The minimum is $1000 at t = 0 years. (ii) The maximum is $1477.46 at t = 8 years.
- Lesson: when there are no critical values, the extrema sit at the endpoints.

**Worked example 6: study effectiveness.** E(t) = 0.5(10 + t·e^(−t/20)) on a 0–10 scale, with up to 30 hours of study available.
- Restrictions: t ∈ [0, 30].
- **Product rule plus chain rule:** E'(t) = 0.5(e^(−t/20) + t·(−1/20)e^(−t/20)).
- Combine over a common denominator and **factor out the exponential:** E'(t) = 0.5·(20e^(−t/20) − t·e^(−t/20))/20 = **(1/40)e^(−t/20)(20 − t)**.
- Set 0 = (1/40)e^(−t/20)(20 − t) **[slip: one line writes (10 − t)]**. Split into factors: (1/40)e^(−t/20) = 0 has **no solution**, and 20 − t = 0 gives t = 20.
- E(20) ≈ 8.68, E(0) = 5, E(30) ≈ 8.35.
- ∴ **20 hours** gives maximum effectiveness.

---

### Day 5: "Solving Optimization Problems: Minimize Cost/Distance/Time"

**Worked example 7: cable from island (cost).** An island is 10 km offshore. The factory is 20 km down the coast from the point nearest the island. Cable costs $1000/km underwater and $700/km on land. Find the landing point, to 1 decimal place.
- Let A = the coast point perpendicular to the island, B = the landing point, x = AB (km), y = the underwater length (km), and C = cost.
- Restrictions: x ∈ [0, 20], a *closed* interval because landing at A or at F is physically possible.
- **Pythagoras:** y² = x² + 10², so y = ±√(x² + 100). "**negative inadmissible**", so y = √(x² + 100).
- C = 1000y + 700(20 − x), so C(x) = 1000(x² + 100)^(1/2) + 14 000 − 700x. The radical is rewritten as a power.
- C'(x) = 500(x² + 100)^(−1/2)(2x) − 700, using the chain rule.
- 0 = 1000x/(x² + 100)^(1/2) − 700, so 700(x² + 100)^(1/2) = 1000x, and (x² + 100)^(1/2) = (10/7)x.
- **Square both sides:** x² + 100 = (100/49)x², so 49x² + 4900 = 100x², 51x² = 4900, and x = ±√(4900/51). Taking the positive root, x = 70/√51 ≈ 9.8.
- C(0) = 24 000, C(70/√51) ≈ 21 141.43, C(20) ≈ 22 360.68.
- ∴ Land the cable **9.8 km from point A**.

**Worked example 8: rowboat (time).** Britney is 24 km from a straight shore. Kevin is 25 km down the shore. She rows at 5 km/h and jogs at 13 km/h. How far from Kevin should she land? **Exact** answer.
- Let A = the shore point perpendicular to Britney, B = the landing point, x = AB, y = the distance rowed, and T = time (h).
- Restrictions: x ∈ [0, 25].
- y = √(x² + 576); the negative root is inadmissible.
- T = y/5 + (25 − x)/13, so T(x) = (1/5)(x² + 576)^(1/2) + 25/13 − (1/13)x.
- **Margin tip (units check):** time = distance ÷ speed. The notes show y/5 as km ÷ (km/h) = h, "instead of" 5y, which gives km²/h. In other words: divide by speed, don't multiply.
- T'(x) = (1/10)(x² + 576)^(−1/2)(2x) − 1/13 = 0, so 1/13 = x/(5(x² + 576)^(1/2)).
- Then 5(x² + 576)^(1/2) = 13x, so 25(x² + 576) = 169x², 144x² = 14 400, x² = 100, and x = ±10. "−10 inadmissible", so x = 10.
- T(0) = 437/65 ≈ 6.7, T(10) = 413/65 ≈ 6.4, T(25) ≈ 6.9.
- 25 − x = 15.
- ∴ Land **15 km from Kevin**. Note the final step: the question asks for the distance from Kevin, not x.

**Worked example count: 11.** That is 1 graph-reading exercise, 2 closed-interval polynomials (1a, 1b) and 8 worksheet optimization problems (Ex. 5 has four parts). The Day 4 "(0, ∞)" example is blank.

---

## 3. Test analysis: "Unit 4 Test: Optimization"

**Format:** 6 pages, 8 questions, **50 marks**. Header instructions: solutions should show *good mathematical form*; you must show your work for full marks; **calculators are permitted**. No time is stated. There is **no formula sheet**: area, volume and surface-area formulas are assumed known. There are **no achievement-chart labels** (K/U, APP, TIPS or COMM are not marked anywhere). Marks appear only as circled per-question totals and page subtotals.

| Q | Section | Type | Marks |
|---|---|---|---|
| 1 | short | Absolute max/min of a cubic on a closed interval | 4 |
| 2 | short | Derivative of a logistic-type function, evaluated and interpreted | 4 |
| 3 | **Full solution** | Fencing with partitioned pens (diagram given), 1 d.p. | 8 |
| 4 | **Full solution** | Closed square-based box, fixed volume, two material costs, 1 d.p. | 9 |
| 5 | **Full solution** | Boat-then-run minimum time (Pythagoras/radical), 1 d.p. | 9 |
| 6 | **Set-up only** | Open-top box from a sheet | 5 |
| 7 | **Set-up only** | Cylinder with fixed surface area, maximize volume | 6 |
| 8 | **Set-up only** | Wire cut into a square and a 3:1 rectangle, maximize total area | 5 |

**Full-solution checklist (Q3–5), printed on the test.** This is what earns the communication/form marks:
- appropriate "let" statements
- a clearly labelled diagram
- necessary restrictions
- the equation to be maximized/minimized
- the critical number(s)
- testing the necessary values
- an appropriate conclusion
- "an optimization style solution"

**Set-up-only checklist (Q6–8):** let statements, labelled diagram, restrictions, and the objective equation **in one variable, expanded and simplified**. Then a bold instruction to stop: do not differentiate, find critical values, or solve. A set-up item earns its marks for a correct one-variable objective plus a correct restriction interval.

**Observed deductions and annotations:**
- Q3 lost 0.5 (7.5/8). The teacher circled "to one decimal place" in the question and wrote "or reduce" beside the unsimplified fraction 50/6. **Final answers must follow the rounding/exact instruction and be simplified.**
- On Q2 the teacher added the rate unit ("per hour") to the interpretation sentence. **Interpretations need units.**

### Question types, paraphrased with the method used

**Q1: closed-interval extrema** (a cubic of the form ax − x³ on [−5, 2]).
- f'(x) = 27 − 3x² = 0, so x² = 9 and x = ±3. **+3 is inadmissible** because it lies outside the interval.
- f(−5) = −10, f(−3) = −54, f(2) = 46.
- Conclusion: absolute max 46 at x = 2 (an endpoint) and absolute min −54 at x = −3.
- The question asks for both the values and the x-values.

**Q2: rate of change, exponential.** P(t) = 70/(1 + 3e^(−0.2t)) is the percent of students passing on a rumour t hours after it starts. Find P'(2) and interpret it, to 1 d.p.
- Quotient rule: P'(t) = [0·(1 + 3e^(−0.2t)) − 70(−0.6e^(−0.2t))]/(1 + 3e^(−0.2t))² = 42e^(−0.2t)/(1 + 3e^(−0.2t))².
- P'(2) ≈ **3.1**.
- Interpretation: 2 hours after the rumour starts, the percent of people passing it on is increasing at about 3.1% per hour.
- This is not an optimization question. It re-tests Unit 3 exponential differentiation with a contextual interpretation sentence.

**Q3: partitioned fencing** (100 m). Two identical pens plus a third pen twice as long, all of width w. The diagram shows a 2l × 2w rectangle: the top row is one long pen, the bottom row is split into two. Let statements are not required.
- Constraint: 6l + 5w = 100 (three horizontal runs of 2l, plus five verticals of w). So l = 50/3 − (5/6)w.
- Restrictions: w ∈ (0, 20).
- The student wrote A = 3lw, so A(w) = 3(50w/3 − 5w²/6) and A'(w) = 3(50/3 − (5/3)w) = 0, giving w = 10. Then A(0) = 0, A(10) = 250, A(20) = 0, and l = 50/6 ≈ **8.3 m**. Answer: each small pen 8.3 m × 10 m (the large pen 16.7 m × 10 m).
- **Caution for our key:** the true total area is 4lw (= 2l·2w), so the maximum area is ≈ 333.3 m², not 250 m². The optimal w and l are unchanged because a constant factor doesn't move the critical point, and the teacher didn't deduct for it.

**Q4: cost minimization, closed square-based box** (V = 534 cm³; sides cost 4¢/cm²; top and bottom cost 8¢/cm²).
- Let s = base side, h = height, P = cost (¢). Two diagrams: the base (s × s) and a side (s × h).
- h = 534/s².
- P = 8(2s²) + 4(4sh), so P(s) = 16s² + 8544/s.
- Restrictions: s > 0 and h > 0, so **s ∈ (0, +∞)**.
- P'(s) = 32s − 8544/s² = 0, so s³ = 267 and s = ∛267 ≈ 6.4 cm.
- Testing, following the Day 4 rule: "P(0) is undefined, check P(1)", P(1) = 8560; P(6.4) ≈ 1990.29¢; "P(+∞) is undefined, check P(100)", P(100) = 160 085.44.
- h ≈ 12.9 cm. Answer: **6.4 cm × 6.4 cm × 12.9 cm**.

**Q5: minimum time, boat then run.** The boat is 2 km from shore. The cottage is 4 km along the shore from the nearest point. Sailing speed is 5 km/h and running speed is 8 km/h. A diagram is given.
- y = √(x² + 4), the negative root inadmissible. T(x) = (1/5)(x² + 4)^(1/2) + 1/2 − x/8, with x ∈ [0, 4].
- T'(x) = x/(5√(x² + 4)) − 1/8 = 0, so 5√(x² + 4) = 8x. Squaring: 39x² = 100, so x = 10/√39 ≈ 1.6 km (the negative root is inadmissible).
- T(0) = 0.9 h, T(1.6) ≈ 0.81 h, T(4) ≈ 0.89 h.
- 4 − x ≈ 2.4. Answer: land **2.4 km from the cottage**, which is 1.6 km from the nearest point. As in Example 8, the final answer converts x into what was asked.

**Q6: set-up, open box** from an 80 × 30 sheet.
- l = 80 − 2x, w = 30 − 2x, V(x) = (80 − 2x)(30 − 2x)x = 2400x − 220x² + 4x³.
- x ∈ (0, 15).
- For reference, the full solution would give x = 20/3, l = 200/3 and w = 50/3, so V ≈ 7407.4 cm³.

**Q7: set-up, cylinder with SA = 150π m², maximize volume.**
- 2πrh + 2πr² = 150π, so h = (150π − 2πr²)/(2πr) = (75 − r²)/r.
- V(r) = πr²·(75 − r²)/r = 75πr − πr³.
- Restriction: 75 − r² > 0, so r ∈ (0, 5√3).
- For reference, the full solution is r = 5 m, h = 10 m.

**Q8: set-up, wire split.** A 4 m wire is cut into two pieces: one forms a square of side s, the other a rectangle of width l and length 3l.
- 4 = 4s + 8l, so l = 1/2 − s/2.
- The total area is labelled "SA" by the student: SA(s) = s² + 3l² = (7/4)s² − (3/2)s + 3/4.
- Restriction: s ∈ (0, 1).
- **Hidden trap:** this objective is an upward-opening parabola. Its only critical point, s = 3/7, is a **minimum**, so the "maximum" is at the boundary s → 1 (all the wire goes to the square, area → 1 m²). The test stops at set-up, so this never surfaces. If we generate this type as a full solution, the endpoint-testing method is exactly what reveals it.

**Content not on the test or in the notes:** motion (velocity/acceleration), the second-derivative test, the first-derivative sign chart, trigonometric optimization, business cost/revenue/profit functions, and point-to-curve distance.

---

## 4. Prerequisites assumed

**From earlier units of this course:**
- power rule, including negative and rational exponents: 2000/r becomes −2000/r², and √(…) is rewritten as (…)^(1/2)
- product rule, quotient rule, chain rule
- derivatives of exponentials: d/dt b^t = b^t ln b, and d/dt e^(kt) = k·e^(kt)

**From earlier courses:**
- factoring, including a common factor and a trinomial
- the quadratic formula, with exact radicals simplified (√300 = 10√3)
- solving linear inequalities, including flipping the sign for a negative coefficient
- solving radical equations by isolating and squaring, then rejecting extraneous or negative roots
- the Pythagorean theorem
- mensuration: perimeter and area of rectangles, volume of a box, V = πr²h and SA = 2πr² + 2πrh for a cylinder; all from memory (no formula sheet)
- compound interest, A = P(1 + i)^t
- distance = speed × time
- exponent laws
- interval notation, ( ) versus [ ]

**Beyond the Ontario curriculum:** nothing. Every problem is polynomial, simple rational, radical or exponential optimization, or a closed-interval extreme-value question. This matches the MCV4U expectations on derivatives and their applications (optimization of polynomial, simple rational and exponential models drawn from real-world contexts). Motion and curve sketching are curriculum topics, but they are *not* in this unit's files; they must live in another unit.

---

## 5. Skills for the practice generator

Every full-solution skill must output the house layout: let statements with units, then a diagram description, then the constraint solved for the second variable, then the primary function in function notation (expanded), then a restrictions block giving an interval, then the derivative, "0 = …" and the solve (with inadmissible roots marked), then function values at the **interval endpoints (even if open) and the critical values**, then back-substitution, then a "∴" conclusion with units that answers exactly what was asked. Rounding follows the question: exact (fractions, radicals) or 1 d.p.

| # | Skill | Difficulty | Method to mirror |
|---|---|---|---|
| 1 | **Extrema from a graph:** read local and absolute max/min values on a closed domain | 1 | The absolute extremum may be at an endpoint. Local requires lower/higher on *both* sides. |
| 2 | **Critical numbers:** find c with f'(c) = 0 (polynomial; optionally rational or radical for "f' undefined") | 1–2 | Set f'(x) = 0, factor, list "critical values are …". |
| 3 | **Absolute extrema on [a, b]**, cubic or quartic | 2–3 | f', factor, mark roots outside [a, b] "inadmissible", evaluate f at the endpoints and critical values, then "∴ absolute max is __ at x = __ …". Use exact fractions at fractional endpoints. |
| 4 | **Rate of change with exponentials:** compute f'(a) for b^t, e^(kt) or logistic forms and interpret in context | 2–3 | Quotient or product plus chain rule, numeric answer to 1 d.p., interpretation sentence with units ("% per hour"). |
| 5 | **Fencing/area:** a river side, a 2 × n grid of pens, or pens of unequal length | 2–3 | Count every fence segment for the linear constraint, solve for l, A(w) = …, restriction (0, b) from l > 0, evaluate A at 0, w*, b. Exact fractional answers allowed. |
| 6 | **Open-top box from a sheet** (cut squares x) | 3–4 | V(x) = (L − 2x)(W − 2x)x expanded, x ∈ (0, W/2), V'(x) quadratic, factor out the GCF, quadratic formula, exact radical, reject the root > W/2, give all three dimensions exactly. |
| 7 | **Cylinder/can:** min surface area for fixed V, or max V for fixed SA, optionally with ≥ constraints giving a closed interval | 3–4 | Isolate h from the constraint, A(r) = 2V/r + 2πr² or V(r) = (SA/2)r − πr³, interval from h ≥ … and r ≥ …, r = ∛(…), evaluate at both ends, 1 d.p. |
| 8 | **Closed box with different material costs**, square base, fixed volume | 3–4 | h = V/s², cost = (top + bottom rate)(2s²) + (side rate)(4sh), s ∈ (0, ∞), so **choose test values** (e.g. s = 1 and s = 100) as stand-in endpoints. |
| 9 | **Exponential optimization:** investment (monotonic, no critical value) or t·e^(−t/k) effectiveness | 2–4 | Product plus chain rule, **factor out e^(…)**, "e^(…) = 0 has no solution", evaluate at the endpoints of [0, T]. |
| 10 | **Min cost or min time, water then land:** Pythagorean radical | 4–5 | y = √(x² + d²) (negative inadmissible), cost/time = rate·distance or distance ÷ speed (units check), derivative as (…)^(−1/2), isolate, **square both sides**, ± root with the negative inadmissible, evaluate at 0, x*, L, then convert to the requested distance (L − x). |
| 11 | **Set-up only** (test section): let statements, diagram, restrictions, one-variable objective expanded | 2–3 | Stop before differentiating. Grade the objective function and the interval. Types: box, cylinder, wire split (watch for a max at an endpoint), fencing. |
| 12 | **Full-solution communication drill:** a given solution is missing items | 1–2 | Check against the 8-item test checklist: lets, diagram, restrictions, objective, critical numbers, testing, conclusion, units/rounding. |

Suggested video gaps, since the videos currently cover only first principles, the power rule and the quotient rule:
- the closed-interval method
- the 8-step optimization template (fencing)
- the open-box quadratic-formula problem
- the can with constraints
- the (0, ∞) test-value trick
- exponential optimization with factoring out e^(…)
- radical cost/time problems with squaring both sides

The last three need product and chain rule videos first.
