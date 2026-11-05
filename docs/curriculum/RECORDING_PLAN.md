# Tangent: Recording Plan for the teacher (MCV4U Units 1–5.5)

This is every video needed for Units 1–5.5, in teaching order: the Drive's unit order and the class notes' day order. Lesson numbers refer to `COURSE_MAP.md`. The board layouts follow `METHODS_AND_NOTATION.md`.

**Board examples.** Every board example below is **our own**. They follow the type and numbers pattern of the class examples but are not copied from the notes or the tests. Every answer was checked with SymPy.

**Status:**
- **[RECORDED]**: 3 videos, already on the site.
- **[TO RECORD]**: 45 videos (37 lesson videos plus 8 add-ons).

**Estimated finished length to record:** about **8.6 hours**. Estimates assume the pace of the existing videos, about 3–4 minutes per fully worked example plus the intro and recap.

### Record these first
Units 2–5.5 all lean on the product rule and the chain rule, and neither has a video yet. Record them before anything else, in this order:
1. **V08** product rule
2. **V12–V15** composite functions and the chain rule (Parts I, II and the power shortcut)
3. **V07** tangent lines
4. **V16** combining the rules

### Board conventions in every video
- Write the rule or definition **first**.
- Keep **"lim_{h→0}"** on every line until the limit is taken.
- End every solution with **∴ …**.
- Give **tangent lines in standard form Ax + By + C = 0**, built from the slope formula. Don't use y = mx + b.
- Use **positive exponents** in final answers (say "tests ask for this").
- When the class names a layout, say its name out loud ("composite-function layout", "Leibniz layout"), so students recognise it on a test.

---

## Unit 1: Derivatives

### V01 [RECORDED] The Derivative from First Principles (U1 L1)
- **Status:** on the site (14:24).
- **Content:** the h-form formula, the polynomial 3x² − 5x, and √(2x − 1) by the conjugate.
- No re-record needed. V02 fills the class's gaps.

### V02 [TO RECORD] First Principles with a Fraction, and Domains (U1 L1 add-on)
- **Cover:**
  - Same step style as V01: f(x+h) on its own line, lim on every line.
  - New: **"·(1/h)"** instead of a stacked fraction, then a common denominator, until the numerator collapses to a multiple of h. Cancel h, let h → 0, and write the ∴ line.
  - The domain of a root vs a root in a denominator (≥ vs >), in set-builder notation.
- **Board examples:**
  1. f(x) = 3/(x + 2) → **f′(x) = −3/(x + 2)²**
  2. f(x) = 1/(2x − 1) → **f′(x) = −2/(2x − 1)²**. Watch the 2 from the inner coefficient.
  3. Domains:
     - f(x) = 5√(x + 4) → {x | x ≥ −4, x ∈ ℝ}
     - g(x) = 2/√(x − 6) → {x | x > 6, x ∈ ℝ}
- **Est. length:** 9 min

### V03 [TO RECORD] Differentiability (U1 L2)
- **Cover:**
  - "Differentiable" means a unique tangent exists.
  - A cusp/corner (class word "cusp"; say "cusp, also called a corner"): the left and right slopes differ.
  - A jump discontinuity and a hole.
  - A cusp is continuous but not differentiable; a discontinuity is never differentiable.
  - Model the two-sentence answer ending "∴ (not) differentiable at x = a".
- **Board examples:**
  1. y = |x − 2| + 1:
     - at x = 0, a straight piece with slope −1 → differentiable;
     - at x = 2, slopes −1 and +1 → cusp → not differentiable.
  2. Piecewise y = x + 1 for x < 1 and y = x − 3 for x ≥ 1: a jump at x = 1, so not differentiable there.
  3. A graph with a hole at x = 3: not differentiable at x = 3.
- **Est. length:** 7 min

### V04 [TO RECORD] Limit Laws (U1 L3)
- **Cover:**
  - The 8 laws, numbered as in class.
  - **One law per line**, with the law noted beside it.
  - Substitute only when Laws 1 and 2 remain.
  - **Check the denominator before using the quotient law.** If it → 0 and the numerator doesn't, the limit DNE (one-sided ±∞). Don't write "29/0, undefined" under Law 6.
- **Board examples:**
  1. lim_{x→−1}(2x³ − 5x + 4) = **7**
  2. lim_{x→2}(x² + 1)(3x − 4) = **10**
  3. lim_{x→3} √(x² + 7)/(x + 1) = **1** (Law 8, then the quotient law)
  4. lim_{x→4} (2x + 1)/(x − 4): the denominator → 0 and the numerator → 9, so LHL → −∞ and RHL → +∞. **∴ DNE**
- **Est. length:** 10 min

### V05 [RECORDED] The Power Rule (U1 L4)
- **Status:** on the site (11:32).
- **Content:** polynomials, constant multiple, constants, negative and fractional exponents, a power of a power.
- No re-record needed. V06 adds the class extras.

### V06 [TO RECORD] Basic Rules: Why They Work, and the Test Traps (U1 L4 add-on)
- **Cover:**
  - **Proof of the constant-multiple rule** (pull k out, then Law 3) and **the sum rule** (regroup, then Law 4). Both are marked "test".
  - Constants that look like functions go to 0.
  - Simplify a power of a power first; expand (ax + b)² first (no chain rule yet).
  - Final answers with **positive exponents** and radicals.
  - Other variable names.
- **Board examples:**
  1. Both proofs written out in full.
  2. y = 3√7 → 0, and y = π² → 0.
  3. y = (2x³)² = 4x⁶ → **24x⁵**
  4. y = (2x − 5)² = 4x² − 20x + 25 → **8x − 20**
  5. y = 6/∜x = 6x^{−1/4} → −(3/2)x^{−5/4} = **−3/(2∜(x⁵))**
  6. h(t) = 4t³ − t + 2 → **h′(t) = 12t² − 1**
- **Est. length:** 10 min

### V07 [TO RECORD] Equations of Tangents (U1 L5)
- **Cover:**
  - The four steps: m = f′(x), then f′(a), then f(a), then the slope formula. Cross-multiply into **standard form**.
  - Points with a given slope: 2, 1 or 0 solutions (discriminant).
  - Horizontal tangents.
  - Note on screen: "y = mx + b gives the same line, but tests want standard form."
- **Board examples:**
  1. y = 4/√x at x = 4: m = −1/4 and the point is (4, 2), giving **x + 4y − 12 = 0**.
  2. y = x² − 4x + 1 with slope 2: x = 3 and the point is (3, −2), giving **2x − y − 8 = 0**.
  3. Points on y = x³ − 3x² + 2 where the slope is 9: x² − 2x − 3 = 0, giving **(−1, −2) and (3, 2)**.
  4. y = x³ + 3x with slope 1: 3x² + 2 = 0 has **no real solution, so there are no points**.
  5. Horizontal tangents of y = x³ − 12x: **(−2, 16) and (2, −16)**.
- **Est. length:** 12 min

### V08 [TO RECORD] The Product Rule (U1 L6)
- **Cover:**
  - Motivation: expand vs two functions; p′ ≠ f′g′.
  - The rule written in full as f′(x)g(x) + f(x)g′(x). Show the mnemonic but say "don't write it on a test".
  - An optional side-work box.
  - Products with roots.
  - "Do NOT rewrite before differentiating" items.
  - A tangent line, substituting before expanding.
- **Board examples:**
  1. p(x) = (x² − 1)(x + 3), both ways: **3x² + 6x − 1**
  2. (2x³ + x)(x⁴ − 5) → **14x⁶ + 5x⁴ − 30x² − 5**
  3. (√x − 2)(4x² + x) → **10x^{3/2} − 16x + (3/2)x^{1/2} − 2**
  4. (x⁻² + 3x)(2x⁻¹ − 4), as written → **−6/x⁴ + 8/x³ − 12**
  5. Tangent to y = (x² + 1)(2x − 3) at x = 2: the point is (2, 5) and m = 14, giving **14x − y − 23 = 0**.
- **Est. length:** 12 min

### V09 [TO RECORD] Proof of the Product Rule, and the Extended Product Rule (U1 L6)
- **Cover:**
  - **The proof by "adding zero"**: subtract and add f(x)g(x+h), split, then Laws 4 and 5, then continuity of g. Use letters other than f and g on one run-through (e.g. u and v) and say "always use the letters the question gives you".
  - The extended rule: group gh, giving f′gh + fg′h + fgh′.
  - Abstract products, factored.
  - Continuity-only reasoning by first principles.
- **Board examples:**
  1. The proof, written out in full.
  2. y = x(2x + 1)(x − 3) → **6x² − 10x − 3**
  3. f(x) = x(x² + 1)(3 − x): find f′(2) without expanding. 5 + 8 − 10 = **3**
  4. x³·g(x) → **x²[3g(x) + xg′(x)]**, and (3x − 2)·k(x) → **3k(x) + (3x − 2)k′(x)**
  5. f(x) = x²·g(x), with g continuous at 0: show f′(0) = 0. lim[h²g(h) − 0]/h = lim h·g(h) = 0·g(0) = **0**. Say why the product-rule shortcut isn't enough here (g′ might not exist).
- **Est. length:** 10 min

### V10 [RECORDED] The Quotient Rule (U1 L7)
- **Status:** on the site (3:09).
- **Content:** (2x + 1)/(x² − 3), f′ and g′ first, g² unexpanded, optional factoring.
- No re-record needed. V11 adds the class extras.

### V11 [TO RECORD] Quotient Rule: the Proof, Tangents and Horizontal Tangents (U1 L7 add-on)
- **Cover:**
  - **The proof via the product rule**, which is what the class examines (5 marks):
    1. r = p/q, so r·q = p.
    2. Product rule: r′q + rq′ = p′.
    3. Isolate r′.
    4. Substitute r = p/q.
    5. Common denominator.
  - Use letters other than f and g, and stress "use the given letters".
  - Tangent in standard form.
  - Horizontal tangents: set only the **numerator** to 0, and factor out a common factor first.
  - An abstract quotient.
- **Board examples:**
  1. The proof with p, q and r.
  2. y = (x² − 3)/(x + 2):
     - y′ = (x² + 4x + 3)/(x + 2)²
     - **tangent at x = 0:** the point is (0, −3/2) and m = 3/4, giving **3x − 4y − 6 = 0**
     - **horizontal tangents:** (x + 1)(x + 3) = 0, giving **(−1, −2) and (−3, −6)**
  3. x⁵/k(x) → **x⁴[5k(x) − xk′(x)]/[k(x)]²**
- **Est. length:** 12 min

### V12 [TO RECORD] Composite Functions (U1 L8)
- **Cover:**
  - f(g(x)): outer and inner.
  - Choose f and g so each is easy to differentiate.
  - Verify by writing f(inner).
  - Order matters.
- **Board examples:**
  1. Decompose each:
     - √(2x² + 5)
     - 4/(x³ − 1)
     - (5x − x²)⁶
     - ∛(7 − 2x)
  2. For f(x) = x² + 1 and g(x) = 3x − 2: f(g(x)) = **9x² − 12x + 5**, but g(f(x)) = **3x² + 1**.
- **Est. length:** 6 min

### V13 [TO RECORD] The Chain Rule, Part I: Function-Notation Layout (U1 L9)
- **Cover:**
  - h′(x) = f′[g(x)]·g′(x).
  - **The required layout:** let f, f′(x), let g, g′(x), **f′[g(x)] on its own line**, then h′. Students lost marks for skipping lines.
  - Helper letters that don't clash with the question's name.
  - A factored final answer.
- **Board examples:**
  1. h(x) = (3x² − 1)⁵ → **30x(3x² − 1)⁴**
  2. k(x) = √(x³ + 4x) → **(3x² + 4)/(2√(x³ + 4x))**
  3. f(x) = 2/(5x − 1)³, using helpers g and h because the question already uses f → **−30/(5x − 1)⁴**
- **Est. length:** 10 min

### V14 [TO RECORD] The Chain Rule, Part II: Leibniz Notation (U1 L10)
- **Cover:**
  - dy/dx = dy/du·du/dx, shown once with u.
  - Then **the test layout without u**: d[(inner)ⁿ]/d(inner) · d(inner)/dx.
  - The substitution line shows **every** factor.
  - Factor the numeric GCF out of the inner derivative.
- **Board examples:**
  1. (2x³ − 5x)⁴ (first with u, then without) → **4(2x³ − 5x)³(6x² − 5)**
  2. √(x² − 6x + 1) → **(x − 3)/√(x² − 6x + 1)**
  3. (x⁴ + 2x²)¹⁰ → 10(…)⁹(4x³ + 4x) = **40x(x² + 1)(x⁴ + 2x²)⁹**
- **Est. length:** 9 min

### V15 [TO RECORD] Chain Rule with the Power Rule (U1 L11)
- **Cover:**
  - The shortcut n[f(x)]ⁿ⁻¹·f′(x).
  - The three instruction modes: "no Leibniz", "show the Leibniz step" and "do not simplify".
  - Products of powers: factor out each base at its **lowest** power, then simplify the bracket.
- **Board examples:**
  1. (6x − 1)⁵ → **30(6x − 1)⁴**
  2. ∜(3 − 2x) → **−1/(2(3 − 2x)^{3/4})**
  3. (x² − 4)³(2x + 1):
     - "do not simplify": [3(x² − 4)²·2x](2x + 1) + (x² − 4)³(2)
     - simplified: **2(x² − 4)²(7x − 4)(x + 1)**
  4. (x − 2)⁴(x + 1)³ → **(x − 2)³(x + 1)²(7x − 2)**
- **Est. length:** 11 min

### V16 [TO RECORD] The Chain Rule, Part III: Combining the Rules (U1 L12)
- **Cover:**
  - Product + chain, quotient + chain, chain of a quotient.
  - **Three ways to the same answer**: quotient rule, product with a negative exponent (factor out the *most negative* power), and chain of a quotient.
  - Writing the Leibniz version after differentiating.
  - Nested abstract chains.
- **Board examples:**
  1. (2x + 1)³(x² − 2)⁴ → **2(2x + 1)²(x² − 2)³(11x² + 4x − 6)**
  2. (x + 1)⁴/(x − 2)⁴, all three ways → **−12(x + 1)³/(x − 2)⁵**
  3. (x² + 3x)²/(2x + 1) → **2x(x + 3)(3x² + 5x + 3)/(2x + 1)²**
  4. y = g([k(3x − 1)]⁴) → **12[k(3x − 1)]³·k′(3x − 1)·g′([k(3x − 1)]⁴)**
- **Est. length:** 15 min

---

## Unit 2: Derivative Applications

### V17 [TO RECORD] Second and Higher-Order Derivatives (U2 L1)
- **Cover:**
  - Notation: y″, d²y/dx², f″, and y⁽³⁾ with brackets.
  - The meanings: rate of change of a rate of change, and acceleration.
  - Simplify and **combine like terms** before differentiating again.
  - Rewriting is quicker than a second quotient rule.
- **Board examples:**
  1. y = x⁶ − 2x³ → **y″ = 30x⁴ − 12x**
  2. f(x) = 4x³ + 6√x → **f″(x) = 24x − 3/(2x^{3/2})**
  3. y = (2x + 3)/(3x):
     - quotient-rule route: y′ = −1/x²
     - rewrite route: 2/3 + x⁻¹
     - either way, **y″ = 2/x³**
  4. f(x) = x⁵ + 2x⁴ − x → **f″(−1) = 4**
  5. y = 2x⁵ − x³ + 7x → **y⁽³⁾ = 120x² − 6**
- **Est. length:** 8 min

### V18 [TO RECORD] Velocity and Acceleration (U2 L2)
- **Cover:**
  - v = s′ and a = v′ = s″, with units.
  - Maximum height: set v = 0.
  - Velocity at a given height: reject t = 0 as "inadmissible" and keep the sign.
  - **When v > 0 on a domain:** use a sign chart (marks were lost without one) and respect the domain.
- **Board examples:**
  1. s(t) = 2t³ − 9t² + 12t → **v = 6(t − 1)(t − 2)** and **a = 12t − 18**
  2. A ball with s(t) = −5t² + 20t + 2:
     - **maximum height 22 m** at t = 2;
     - back at 2 m when t = 4 (t = 0 is inadmissible), with **v(4) = −20 m/s**.
  3. s(t) = t³ − 6t² + 9t on 0 ≤ t ≤ 5: v = 3(t − 1)(t − 3), so **v > 0 for 0 ≤ t < 1 and 3 < t ≤ 5**.
- **Est. length:** 12 min

### V19 [TO RECORD] Implicit Differentiation (U2 L3)
- **Cover:**
  - Explicit vs implicit.
  - **The required Leibniz layout:**
    - d/dx of every term;
    - the chain step d(y-term)/dy·dy/dx written out;
    - the product rule in Leibniz pieces;
    - collect the dy/dx terms, factor and divide.
  - Substitute the point *after* solving.
  - The tangent in standard form.
- **Board examples:**
  1. x² + 9y² = 45 at (3, 2): dy/dx = −x/(9y), so m = −1/6, giving **x + 6y − 15 = 0**.
  2. 3x²y − y² = 4x → **dy/dx = (4 − 6xy)/(3x² − 2y)**
  3. √x + √y = 6 at (16, 4): m = −1/2, giving **x + 2y − 24 = 0**.
  4. x³ + y³ = 6xy → **dy/dx = (2y − x²)/(y² − 2x)**
- **Est. length:** 14 min

### V20 [TO RECORD] Implicit Second Derivatives (U2 L3 add-on)
- **Why it's needed:** it is on the test but not in the notes.
- **Cover:**
  - Write dy/dx = −k·x·y⁻¹.
  - Product rule with d(y⁻¹)/dy·dy/dx.
  - Substitute dy/dx.
  - Simplify over y³.
  - **Substitute the original equation** to finish. The answer must be in x and y only.
- **Board example:** 4x² + y² = 16 → dy/dx = −4x/y → **d²y/dx² = −4(y² + 4x²)/y³ = −64/y³**
- **Est. length:** 7 min

### V21 [TO RECORD] Related Rates, Part I: Circles, Spheres, Squares (U2 L4)
- **Cover:**
  - **The template:** Determine … at the instant … / Given (signed, with units) / equation / differentiate with respect to t in Leibniz / side calculations in a right-hand column / substitute *after* differentiating / ∴ with units and increasing/decreasing.
  - "Types of questions": given r, given A, or given time.
- **Board examples:**
  1. A circle's radius grows at 2 cm/s:
     - dA/dt at r = 5 → **20π cm²/s**
     - at A = 49π (r = 7) → **28π cm²/s**
     - at t = 6 s from r = 0 (r = 12) → **48π cm²/s**
  2. A sphere deflates at 10 cm³/s. At r = 5, **dr/dt = −1/(10π) cm/s**: "the radius is decreasing at 1/(10π) cm/s".
  3. A square with ds/dt = 3 cm/s, at A = 64 → **dA/dt = 48 cm²/s**.
- **Est. length:** 12 min

### V22 [TO RECORD] Related Rates, Part II: Spheres, Cylinders, Prisms (U2 L5)
- **Cover:**
  - The instant value from V or from elapsed time (state "starting empty").
  - Constant vs changing quantities. With a constant radius, substitute r first *or* use the product rule with dr/dt = 0; show both.
  - Distractor data.
  - The extended product rule for boxes.
- **Board examples:**
  1. A sphere fills at 12π cm³/s. At V = 288π (r = 6), **dr/dt = 1/12 cm/s**. The same answer comes from "after 24 s, starting empty".
  2. A cylinder of radius 3 m (tank 10 m tall, water 6 m deep) drains at 4 m³/min → **dh/dt = −4/(9π) m/min**. Point out the distractors.
  3. A box with l = 5, w = 4, h = 3 cm and dl/dt = 1, dw/dt = −2, dh/dt = 0.5 cm/s → **dV/dt = −8 cm³/s**, decreasing.
  4. A rectangle with l = 8, w = 3, dl/dt = 2, dw/dt = −1 → **dA/dt = −2 cm²/s**.
- **Est. length:** 12 min

### V23 [TO RECORD] Related Rates, Part III: Ladders and Moving Objects (U2 L6)
- **Cover:**
  - **Signs are critical:** right and up are +; left, down, west and south are −.
  - Let statements and a labelled diagram.
  - Signed positions x = x₀ + (dx/dt)t.
  - Reject the negative root.
  - Mention staggered starts and an object crossing the origin (practice covers these).
- **Board examples:**
  1. A 13 m ladder whose base slides out at 1 m/s, base 5 m from the wall: y = 12, so **dy/dt = −5/12 m/s (≈ 0.417 m/s down)**.
  2. Two cars leave the same point. One goes west at 40 km/h, the other north at 30 km/h. After 2 h, x = −80, y = 60 and c = 100, giving **dc/dt = 50 km/h**, increasing.
- **Est. length:** 13 min

### V24 [TO RECORD] Related Rates, Part IV: Similar Triangles and Cones (U2 L7)
- **Cover:**
  - Show the wrong approach first: the product rule on (1/3)πr²h leaves an unknown dr/dt, so r must be eliminated.
  - A formal **AA~ proof** on nested triangles.
  - r = (R/H)h, and "don't substitute r: it isn't constant".
  - V = c·h³.
- **Board examples:**
  1. A cup with h = 3r, filled at 12 cm³/s, depth 9 cm: V = πh³/27, so **dh/dt = 4/(3π) cm/s**.
  2. A conical tank 8 m deep with a 4 m top radius (r = h/2), filling at 2 m³/min, at h = 4: **dh/dt = 1/(2π) m/min**.
- **Est. length:** 14 min

### V25 [TO RECORD] Related Rates Recap: the 6-Step Strategy (U2 L8)
- **Cover:**
  - The six steps.
  - The formula bank to memorise (there is no formula sheet).
  - **"Never substitute a changing value before differentiating."**
  - Constant volume means dV/dt = 0.
  - An error-spotting example.
- **Board examples:**
  1. A cylinder of constant volume with r = 2 cm and h = 5 cm, dr/dt = 0.1 cm/s: **dh/dt = −1/2 cm/s**, so the height is decreasing at 1/2 cm/s.
  2. Mark a "solution" that substituted r = 4 into a cone before differentiating, and find where it breaks.
- **Est. length:** 10 min

---

## Unit 3: Derivatives of Exponential & Logarithmic Functions

### V26 [TO RECORD] The Number e and the Derivative of eˣ (U3 L1)
- **Cover:**
  - A table of eˣ with its tangent slopes: "eˣ is its own derivative", not proved.
  - e^{g(x)} in **both** layouts:
    - composition (let g, let f, f′(g(x)), h′ = f′(g(x))·g′(x));
    - Leibniz (d(e^{inner})/d(inner)·d(inner)/dx).
  - The product rule with factoring.
  - A 2-minute compound-interest aside, (1 + 1/n)ⁿ → e.
- **Board examples:**
  1. e^{5x} → **5e^{5x}**, in both layouts
  2. e^{x³ − 2x} → **(3x² − 2)e^{x³ − 2x}**
  3. 4e^{x²} → **8xe^{x²}**
  4. 2x⁴e^{3x} → **2x³e^{3x}(4 + 3x)**
- **Est. length:** 12 min

### V27 [TO RECORD] The Natural Logarithm and Its Derivative (U3 L2)
- **Cover:**
  - ln x as the inverse of eˣ, from the graphs.
  - **The proof of d/dx ln x from e^y = x** ("may be on the test").
  - stuff′/stuff in both layouts.
  - ln(kx) → 1/x, and ln e, ln 5 are constants.
  - **Log laws before differentiating**, shown against the direct route.
  - A quotient containing ln.
- **Board examples:**
  1. ln(2x² + 3x), in both layouts → **(4x + 3)/(2x² + 3x)**
  2. ln(7x) → **1/x**, worked both ways
  3. ln(x³ + eˣ) → **(3x² + eˣ)/(x³ + eˣ)**
  4. (ln x³)/(2x) → **(3 − ln x³)/(2x²)**
  5. ln(x²/(x − 4)), with and without log laws → **(x − 8)/(x(x − 4))**
- **Est. length:** 14 min

### V28 [TO RECORD] Derivative of the Exponential Function bˣ (U3 L3)
- **Cover:**
  - **The derivation**: ln of both sides, then differentiate implicitly ("fair for the test").
  - b^{g(x)} in the composition layout (the test requires it on one item) and in Leibniz.
  - Write the constant first in the final answer.
  - A product as a single fraction.
- **Board examples:**
  1. 5^{x²+1} → **2x(ln 5)5^{x²+1}**
  2. 3ˣ → **(ln 3)3ˣ**
  3. 4^{3x−1} → **3(ln 4)4^{3x−1}**
  4. 2^{ln x} → **(ln 2)2^{ln x}/x**
  5. 5ˣ ln x → **(5ˣ/x)(x ln 5 ln x + 1)**
- **Est. length:** 10 min

### V29 [TO RECORD] Derivative of the Logarithmic Function log_b x (U3 L4)
- **Cover:**
  - Change of base.
  - **Three derivations of 1/(x ln b)**.
  - log_b(g(x)) in both layouts, factoring the numerator.
  - Base-10 "log".
  - A triple chain vs the power law.
  - f′(a) exactly, simplifying with log laws first.
  - A tangent line with ln b in its coefficients.
- **Board examples:**
  1. log₃(x² + 4x) → **2(x + 2)/((x² + 4x) ln 3)**
  2. log₂(5x − 1) → **5/((5x − 1) ln 2)**
  3. log(x³ + 2) → **3x²/((x³ + 2) ln 10)**
  4. log₅(2x + 3)⁴, by the triple chain and by the power law → **8/((2x + 3) ln 5)**
  5. g(x) = x² log₃√(x + 8): rewrite as ½x² log₃(x + 8), giving **g′(1) = (36 ln 3 + 1)/(18 ln 3)**.
  6. Tangent to y = 3ˣ log₃(x²) at x = 1: the point is (1, 0) and m = 6/ln 3, giving **6x − y ln 3 − 6 = 0**.
- **Est. length:** 14 min

### V30 [TO RECORD] Exponential & Log Recap: Methods and Implicit Differentiation (U3 L5)
- **Cover:**
  - One function, two routes (log laws vs direct).
  - **Implicit differentiation with exponentials and logs in the Leibniz layout**: the product rule inside e^{xy}, and two methods for log_b(xy).
- **Board examples:**
  1. ln((x + 2)/(3x²)), both ways → **−(x + 4)/(x(x + 2))**
  2. e^{xy} = 2x − y → **dy/dx = (2 − ye^{xy})/(xe^{xy} + 1)**
  3. log₃(xy) = x², both methods → **dy/dx = y(2x² ln 3 − 1)/x**
  4. 2ˣ + 5^y = y³ → **dy/dx = 2ˣ ln 2/(3y² − 5^y ln 5)**
- **Est. length:** 12 min

### V31 [TO RECORD] Exponential & Log Applications: Test Question Types (U3 L5 add-on)
- **Why it's needed:** these item types are on the test but not in the notes.
- **Cover:**
  - Horizontal tangents (solve ln x = c, and reject values outside the domain).
  - A factored second derivative.
  - Motion with e^{−t/k}.
  - A "show that" item.
  - A tangent to eˣ over a quadratic.
  - A growth-model rate with units.
- **Board examples:**
  1. y = x² ln x: y′ = x(2 ln x + 1). x = 0 is not in the domain, and ln x = −½, giving the point **(e^{−1/2}, −1/(2e))**.
  2. g(x) = e^{3x}(2 − x) → g′ = e^{3x}(5 − 3x) → **g″ = 3e^{3x}(4 − 3x)**
  3. s(t) = 80(t/4 − 1 + e^{−t/4}) → v = 20(1 − e^{−t/4}) → **v(8) = 20 − 20/e² m/s**
  4. y = Ae^{4x} + Be^{−4x}: show **y″ = 16y**.
  5. f(x) = eˣ/(x² + 3) at x = 1: the point is (1, e/4) and m = e/8, giving **ex − 8y + e = 0**.
  6. V(t) = 800·2^{t/5} → **V′(10) = 640 ln 2 dollars/year**
- **Est. length:** 12 min

---

## Unit 4: Optimization

### V32 [TO RECORD] Absolute Maximum and Minimum on an Interval (U4 L1)
- **Cover:**
  - Local vs absolute, read from a graph; the absolute minimum can sit at an endpoint.
  - Critical numbers: f′ = 0 or f′ DNE.
  - **The closed-interval method:** evaluate f at the critical values and the endpoints, and mark outside roots "inadmissible".
  - Ties.
  - A rate-of-change interpretation sentence with units, since the test pairs this with a logistic model.
- **Board examples:**
  1. f(x) = x³ − 6x² + 9x + 1 on [−1, 4]: f = −15, 5, 1, 5, giving **max 5 at x = 1 and x = 4**, and **min −15 at x = −1**.
  2. f(x) = x⁴ − 8x² + 3 on [−1, 3]: x = −2 is inadmissible, giving **max 12 at x = 3** and **min −13 at x = 2**.
- **Est. length:** 10 min

### V33 [TO RECORD] Steps to Solving Optimization Problems: Maximizing Area (U4 L2)
- **Cover:**
  - **The 8 steps:** diagram, let statements (with units), constraint, objective in function notation, restrictions (negatives flip the inequality), derivative = 0, test the endpoints **even on an open interval** plus the critical value, back-substitute, then ∴.
  - Counting fence segments.
- **Board examples:**
  1. 600 m of fence with one side along a wall: A(w) = 600w − 2w², w ∈ (0, 300). **150 m × 300 m, giving 45 000 m²**.
  2. 120 m of fence for 6 equal pens in a 2 × 3 grid: 9w + 8l = 120, A(w) = 90w − (27/4)w², w ∈ (0, 40/3). **Each pen 20/3 m × 15/2 m, 300 m² in total**.
- **Est. length:** 13 min

### V34 [TO RECORD] Max Volume and Min Surface Area (U4 L3)
- **Cover:**
  - An open box from a sheet. Expand V(x), take the tighter restriction, and use the quadratic formula with exact simplified radicals.
  - A can: isolate h, then the objective A(r). "At least" constraints give a **closed** interval.
- **Board examples:**
  1. A 24 × 9 cm sheet: V = 4x³ − 66x² + 216x and x ∈ (0, 4.5). V′ = 12(x − 2)(x − 9), and 9 is inadmissible. **20 × 5 × 2 cm, V = 200 cm³**.
  2. A 40 × 20 cm sheet: x = 10 − 10√3/3 ≈ 4.23. **(20 + 20√3/3) × (20√3/3) × (10 − 10√3/3) cm, ≈ 1539.6 cm³**.
  3. A closed can of 500 cm³ with diameter ≥ 4 cm and height ≥ 3 cm: A(r) = 1000/r + 2πr² and r ∈ [2, √(500/(3π))] ≈ [2, 7.28]. r = ∛(250/π) ≈ **4.3 cm**, h ≈ **8.6 cm**. A(2) ≈ 525.1, A(4.3) ≈ 348.7 and A(7.28) ≈ 470.6.
- **Est. length:** 14 min

### V35 [TO RECORD] Optimization with Exponential Functions and Open Domains (U4 L4)
- **Cover:**
  - No critical values means the extrema are at the endpoints.
  - Product + chain rule, then factor out e^{…}: "e^{…} = 0 has no solution".
  - **On (0, ∞), choose test values to act as endpoints.** This is the notes' Day 4 rule, and the notes' example was left blank.
- **Board examples:**
  1. $2000 at 4% compounded annually for 10 years: A′(t) = 2000(1.04)ᵗ ln 1.04 > 0. **Min $2000 at t = 0; max ≈ $2960.49 at t = 10**.
  2. C(t) = 5te^{−t/4} on [0, 12]: C′ = (5/4)e^{−t/4}(4 − t). **Max ≈ 7.36 at t = 4** (vs 0 and ≈ 2.99).
  3. A closed square-based box of 250 cm³, top and bottom 6¢/cm², sides 3¢/cm²: C(s) = 12s² + 3000/s with s ∈ (0, ∞). Test C(1) = 3012, C(5) = 900 and C(100) = 120 030. **5 × 5 × 10 cm, $9.00**.
- **Est. length:** 11 min

### V36 [TO RECORD] Minimizing Cost, Distance and Time (U4 L5)
- **Cover:**
  - y = √(x² + d²), with the negative root inadmissible.
  - Cost = rate × distance; time = distance ÷ speed (with a units check).
  - Rewrite as a power, differentiate with the chain rule, isolate the root and **square both sides**.
  - **Convert x into what was asked.**
- **Board examples:**
  1. An island 6 km offshore and a town 15 km along the coast; cable $5000/km underwater and $3000/km on land: x = 9/2. C(0) = 75 000, C(4.5) = 69 000 and C(15) ≈ 80 777.47. **Land 4.5 km from the nearest point (10.5 km from town)**.
  2. A rower 3 km offshore heading for a point 8 km along the shore, rowing 4 km/h and walking 5 km/h: x = 4. T = 2.35, 2.05 and ≈ 2.14 h. **Land 4 km from the destination**.
- **Est. length:** 14 min

### V37 [TO RECORD] Optimization Set-Ups: Stop Before Differentiating (U4 L5 add-on)
- **Why it's needed:** the test has three set-up-only questions worth 16 marks.
- **Cover:**
  - What earns the marks: let statements, a diagram, restrictions, and the objective **in one variable, expanded**.
  - Then STOP.
- **Board examples:**
  1. A cylinder with SA = 96π: h = (48 − r²)/r, so **V(r) = π(48r − r³), r ∈ (0, 4√3)**.
  2. 10 m of wire cut into a square and a circle: **A(s) = s² + (5 − 2s)²/π, s ∈ (0, 5/2)**. Say in one sentence why a full solution would find the maximum at an endpoint.
- **Est. length:** 7 min

---

## Unit 5: Curve Sketching

### V38 [TO RECORD] Increasing/Decreasing and the First Derivative Test (U5 L1 + L2)
- **Cover:**
  - The sign of f′ and rising/falling.
  - Critical numbers: f′ = 0, f′ DNE, and **x-values excluded from the domain (VA/hole)**.
  - **The sign line "as demonstrated in class"**: ticks, +ve/−ve, ↗/↘ and labels.
  - The open-interval house style, split at every critical value.
  - A repeated root with no sign change.
- **Board examples:**
  1. f(x) = (x + 2)²(x − 1): f′ = 3x(x + 2). **Local max (−2, 0), local min (0, −4)**. Increasing x ∈ (−∞, −2) ∪ (0, +∞); decreasing (−2, 0).
  2. f(x) = 3x⁴ + 4x³: f′ = 12x²(x + 1). **Local min (−1, −1), nothing at 0**. Decreasing (−∞, −1); increasing (−1, 0) ∪ (0, +∞).
  3. f(x) = x^{2/3}: f′ = 2/(3∛x) does not exist at 0 and goes − to +, so **local min (0, 0)** (a cusp).
  4. f(x) = x³(1 + 3/x), x ≠ 0: f′ = 3x(x + 2). **Local max (−2, 4)**. At 0 there is a hole, so **no extremum** even though the sign changes.
- **Est. length:** 15 min

### V39 [TO RECORD] Concavity and Points of Inflection (U5 L3)
- **Cover:**
  - Concave up/down via tangent slopes, and the link to f″.
  - A POI only where f″ **changes sign**.
  - The f″ sign line with up/down.
  - Reading concavity from a graph of f″: state the rule first.
- **Board examples:**
  1. f(x) = x⁴ − 6x² + 1: f″ = 12(x − 1)(x + 1). **POIs (±1, −4)**. Up (−∞, −1) ∪ (1, +∞); down (−1, 1).
  2. f(x) = 2 + 4x − x⁴: f″ = −12x². **No POI**. Concave down (−∞, 0) ∪ (0, +∞).
- **Est. length:** 9 min

### V40 [TO RECORD] The Second Derivative Test (U5 L4)
- **Cover:**
  - "∵ f″(c) > 0 ∴ local min".
  - **When f″(c) = 0, the test is inconclusive.** Say so, then use the first derivative test.
  - Correct the notes' error on screen: x⁴ *does* have a minimum.
  - Some test questions accept only this method.
- **Board examples:**
  1. f(x) = 2x³ − 3x² − 12x + 5 → **max (−1, 12), min (2, −15)**
  2. f(x) = x⁴ + 2: f″(0) = 0, so the test is inconclusive. The FDT goes − to +, giving **local min (0, 2)**.
  3. f(x) = x⁴ − 4x³ + 10: f″(0) = 0, so the test is inconclusive, and the FDT shows no extremum at 0. f″(3) = 36 > 0, giving **local min (3, −17)**.
- **Est. length:** 8 min

### V41 [TO RECORD] Sketching Polynomial Functions (U5 L5)
- **Cover:**
  - **The full checklist:** intercepts (factor theorem plus long division, multiplicity), y-intercept, the f′ line, extrema and intervals, the f″ line, POIs and concavity, then the sketch with end behaviour and every point labelled.
  - When a root is messy, the test gives it.
- **Board examples:**
  1. f(x) = x³ − 3x² − 9x + 27 = (x − 3)²(x + 3), using f(3) = 0:
     - intercepts (−3, 0), (3, 0) (a double root) and (0, 27);
     - **local max (−1, 32), local min (3, 0), POI (1, 16)**;
     - increasing (−∞, −1) ∪ (3, +∞); concave down (−∞, 1).
  2. f(x) = x⁴ − 4x³ = x³(x − 4):
     - **local min (3, −27), POIs (0, 0) and (2, −16)**;
     - decreasing (−∞, 0) ∪ (0, 3); concave up (−∞, 0) ∪ (2, +∞).
- **Est. length:** 15 min

### V42 [TO RECORD] Holes and Asymptotes (U5 L6)
- **Cover:**
  - **Factor first.** A cancelled factor is a hole, with y from the simplified form. The remaining zeros are VAs.
  - HA by the degree rules.
  - **LOA = the long-division quotient.**
  - Degree difference ≥ 2 means none.
  - A boxed summary with "none".
  - Crossing checks.
  - The cancellation trap.
- **Board examples:**
  1. (3x + 1)/(2x − 4) → **VA x = 2, HA y = 3/2**
  2. (x² − 4)/(x² − x − 2) → **hole (2, 4/3), VA x = −1, HA y = 1**
  3. (x² + 3x + 1)/(x + 1) → **LOA y = x + 2**, which it does not cross
  4. (x³ + 1)/(x − 2) → **no HA, no LOA**
  5. (3x² + 6x)/(x + 2) = 3x for x ≠ −2 → **no asymptotes**, hole (−2, −6)
  6. (x² + 2x − 3)/(x² − 4) **crosses its HA at (−1/2, 1)**; (2x² + 1)/(x² + 3) **never crosses y = 2**
- **Est. length:** 12 min

### V43 [TO RECORD] Sketching Rational Functions (U5 L7)
- **Cover:**
  - The rational checklist, with f′ and f″ **given** as in class.
  - VAs go on both sign lines.
  - **A concavity change at a VA is not a POI.**
  - Dashed, labelled asymptotes.
- **Board examples:**
  1. f(x) = (x + 3)/(x − 1), with f′ = −4/(x − 1)² and f″ = 8/(x − 1)³ given:
     - VA x = 1, HA y = 1, intercepts (−3, 0) and (0, −3);
     - always decreasing; **no extrema, no POI**;
     - concave down (−∞, 1), up (1, +∞).
  2. f(x) = 4/(x² − 4), with f′ = −8x/(x² − 4)² and f″ = 8(3x² + 4)/(x² − 4)³ given:
     - VAs x = ±2, HA y = 0, no x-intercept;
     - **local max (0, −1)**;
     - increasing (−∞, −2) ∪ (−2, 0);
     - concave up (−∞, −2) ∪ (2, +∞), down (−2, 2).
- **Est. length:** 15 min

### V44 [TO RECORD] Sketching More Rational Functions (U5 L8)
- **Cover:**
  - A hole plus an LOA in one function.
  - Odd-symmetric functions that cross the HA at their intercepts.
- **Board examples:**
  1. f(x) = (x³ − 2x² + x − 2)/(x² − 4) = (x² + 1)/(x + 2), x ≠ 2. Given f′ = (x² + 4x − 1)/(x + 2)² and f″ = 10/(x + 2)³:
     - **hole (2, 5/4)**, VA x = −2, **LOA y = x − 2** (not crossed), y-intercept (0, 1/2);
     - **local max (−2 − √5, −4 − 2√5 ≐ −8.47)** and **local min (−2 + √5, 2√5 − 4 ≐ 0.47)**;
     - no POI; concave down (−∞, −2), up (−2, 2) ∪ (2, +∞).
  2. f(x) = (3x² − 3)/x³. Given f′ = (−3x² + 9)/x⁴ and f″ = (6x² − 36)/x⁵:
     - x-intercepts (±1, 0), VA x = 0, HA y = 0 (crossed at the x-intercepts);
     - **local max (√3, 2√3/3 ≐ 1.15)**, local min (−√3, −1.15);
     - **POIs (±√6, ±5√6/12 ≐ ±1.02)**.
- **Est. length:** 15 min

---

## Unit 5.5: Derivatives of Trigonometric Functions

### V45 [TO RECORD] Limits of Trig Functions (5.5 L1)
- **Cover:**
  - lim sinθ and lim cosθ from the graphs.
  - The sinθ/θ table: **radians!**
  - lim cosθ/θ DNE ("not helpful").
  - **(cos x − 1)/x → 0 by the conjugate.**
  - Special limits: multiply by a/a and say "as x → 0, ax → 0". A bare answer scores 0.
- **Board examples:**
  1. The table for θ = 0.1, 0.01, 0.001 (sinθ/θ, in radians).
  2. lim (cos x − 1)/x = **0**
  3. lim sin(6x)/(5x) = **6/5**
  4. lim 3x/sin(2x) = **3/2**
- **Est. length:** 10 min

### V46 [TO RECORD] The Derivative of sin x (5.5 L1)
- **Cover:**
  - **First principles:** the compound angle formula, grouping (cos h − 1), splitting the limits, then the special limits 0 and 1.
  - sin(g(x)) in **both** layouts.
  - Drill: identity first, powers of sine, exponential and log inners, a product.
- **Board examples:**
  1. sin(4x² − 3x), both layouts → **cos(4x² − 3x)(8x − 3)**
  2. 2 sin x cos x = sin 2x → **2cos 2x**
  3. sin⁴(2x³ + 1) → **24x² sin³(2x³ + 1)cos(2x³ + 1)**
  4. 3 sin(eˣ) → **3eˣcos(eˣ)**
  5. sin(ln 2x) → **cos(ln 2x)/x**
  6. eˣ sin x → **eˣ(sin x + cos x)**
- **Est. length:** 12 min

### V47 [TO RECORD] Derivatives of cos x and tan x (5.5 L2)
- **Cover:**
  - cos x by first principles **and** the class's "Or" method (differentiate sin² + cos² = 1 with Leibniz links, noting cos x ≠ 0).
  - tan x by the quotient rule plus the Pythagorean identity.
  - The chain rule in both layouts, including a **3-link Leibniz chain**.
  - The "stuff" summary.
- **Board examples:**
  1. cos(4x² − 3x) → **−sin(4x² − 3x)(8x − 3)**, and tan(4x² − 3x) → **sec²(4x² − 3x)(8x − 3)**
  2. −2cos(3x + 1) → **6 sin(3x + 1)**
  3. cos³(x² + 4), by the power-trig-inner route and the 3-link Leibniz route → **−6x cos²(x² + 4)sin(x² + 4)**
  4. x²cos 2x → **2x cos 2x − 2x² sin 2x**
  5. 3tan(x² − 1) → **6x sec²(x² − 1)**
  6. cos(tan x) → **−sin(tan x)sec²x**
  7. tan⁵(2x³) → **30x² tan⁴(2x³)sec²(2x³)**
- **Est. length:** 13 min

### V48 [TO RECORD] Trig Derivatives at Special Angles, and Tangent Lines (5.5 L2 add-on)
- **Why it's needed:** these are the quiz's biggest items.
- **Cover:**
  - Differentiate fully, *then* substitute exact special-angle values (special triangles or graphs).
  - A tangent in standard form with π and √.
  - Simplifying a quotient with the Pythagorean identity.
  - Negative powers of trig.
  - Optional: sec x via the quotient rule.
- **Board examples:**
  1. f(x) = √(cos 2x + 3) → **f′(π/4) = −1/√3**
  2. y = x + 2 sin x at x = π/3: the point is (π/3, π/3 + √3) and m = 2, giving **6x − 3y − π + 3√3 = 0**.
  3. eˣ/sin x → **eˣ(sin x − cos x)/sin²x**
  4. [cos(eˣ)]⁻² → **2eˣ sin(eˣ)/cos³(eˣ)**
  5. x²cos(sin x) → **2x cos(sin x) − x² cos x sin(sin x)**
- **Est. length:** 12 min

---

## Summary

| Unit | Videos | Recorded | To record | Est. minutes to record |
|---|---|---|---|---|
| 1 Derivatives | 16 | 3 (V01, V05, V10) | 13 | 133 |
| 2 Derivative Applications | 9 | 0 | 9 | 102 |
| 3 Exponential & Log | 6 | 0 | 6 | 74 |
| 4 Optimization | 6 | 0 | 6 | 69 |
| 5 Curve Sketching | 7 | 0 | 7 | 89 |
| 5.5 Trig Derivatives | 4 | 0 | 4 | 47 |
| **Total** | **48** | **3** | **45** | **≈ 514 (≈ 8.6 h)** |

All 37 lessons without a video get at least one video. The 8 add-ons are:
- V02, V06 and V11 (for the recorded lessons);
- V09 (the product-rule proof and extended rule);
- V20 (implicit second derivatives);
- V31 (exponential and log test types);
- V37 (optimization set-ups);
- V48 (trig at special angles and tangent lines).
