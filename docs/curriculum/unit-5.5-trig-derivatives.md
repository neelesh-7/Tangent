# Unit 5.5 — Derivatives of Trigonometric Functions

Source folder: Drive `5.5. Derivatives of Trigonometric Functions` (id `1awJyAWaEE-Qjg9AR-ZVHlkJsG3MkZBeK`).
Course code on pages: MCV 4UI. Page headers: "Unit 5 Day 8" and "Unit 5 Day 9", so the topic is taught over **two class days**.

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Derivatives_of_Trigonometric_Functions_Notes.pdf | 1JufaF4SqXUwv9Sw2FbNEuitpG1ASj_yq | 11 | Drive text extraction, which was mostly garbled because the work is handwritten. I then downloaded the file and **viewed every page as an image**, with high-dpi zooms of the faint handwriting on pp. 2, 4, 5, 6, 8, 11 and the calculator table on p. 1. |
| Derivatives_of_Trigonometric_Functions_Quiz.pdf | 1MRcfOPX6ovL4Er9K3xwhc1FvarZhAj8s | 2 | Text extraction was garbled. I downloaded the file and **viewed both pages as images**, with zooms of every question. |

The folder listing shows only these 2 files. I read all 13 pages.
Local copies and page renders are in `docs/curriculum/raw/5.5/`.

The notes are a printed fill-in template, and the solutions are handwritten in pencil. The quiz is a **completed, graded student copy** that scored 30/30 and is marked "Perfect!". The worked solutions on the quiz are therefore student work that the teacher marked fully correct. It is not an answer key.

---

## 2. Lesson sequence (as the notes present it)

### Day 8 — "Limits of Trig Functions – The Sine Function"

**Learning goals (implied):** know the basic trig limits, establish the two special limits lim sinθ/θ = 1 and lim (cos x − 1)/x = 0, use them to derive d/dx sin x from first principles, and apply the chain rule to sine.

#### 2.1 "First, some basic limits."
Each limit is read from a printed graph of y = sinθ or y = cosθ. The notation is lim with θ→0 underneath.
1. lim_{θ→0} sinθ = **0**, read from the graph of y = sinθ.
2. lim_{θ→0} cosθ = **1**, read from the graph of y = cosθ.
3. lim_{θ→0} sinθ/θ = **1**. The notes justify this with a table headed "Check with your calculator (in radians!)":
   - θ = 0.01 → 0.999983̄
   - θ = 0.001 → 0.9999983̄. The true value is 0.99999983̄, so the notes drop one 9.
   - θ = 1×10⁻¹⁷ → 1
   - **The justification is numerical only.** The notes do not use a squeeze theorem or geometric proof, which is a common alternative. The **warning is radian mode**.
- **Aside:** lim_{θ→0⁺} cosθ/θ = +∞ and lim_{θ→0⁻} cosθ/θ = −∞, so this limit does not exist. The notes say this result is "not very helpful", which shows students that only the sin/θ form is the useful one.

#### 2.2 Example 4 — Evaluate lim_{x→0} (cos x − 1)/x
The method is to **multiply by the conjugate**, then split into a product of known limits.
1. Multiply by (cos x + 1)/(cos x + 1).
2. This gives (cos²x − 1) / [x(cos x + 1)].
3. A side note uses the Pythagorean identity: 1 − cos²x = sin²x, so −1 + cos²x = −sin²x. The expression becomes −sin²x / [x(cos x + 1)].
4. Rewrite as −1·(sin x · sin x)/[x(cos x+1)], then as (−1) · (sin x / x) · sin x · 1/(cos x + 1).
5. Split into a product of limits: lim(−1) · lim(sin x/x) · lim(sin x) · lim 1/(cos x+1).
6. Evaluate: (−1)(1)(0)(½) = **0**.

Each line is written with "lim x→0" and "=" running down the left side.

#### 2.3 "Finally, if f(x) = sin x, determine f′(x) using first principles."
1. f′(x) = lim_{h→0} [f(x+h) − f(x)]/h
2. = lim [sin(x+h) − sin x]/h
3. = lim [sin x cos h + cos x sin h − sin x]/h. This uses the **compound angle formula**, which the notes apply without stating it.
4. = lim [sin x(cos h − 1) + cos x sin h]/h, by grouping the sin x terms.
5. = lim [sin x(cos h − 1)/h] + lim [cos x sin h/h], by splitting into two limits.
6. = sin x · lim (cos h − 1)/h + cos x · lim (sin h/h). The x-terms are pulled out as constants with respect to h.
7. = sin x · 0 + cos x · 1 = **cos x**.
8. Conclusion: "∴ If f(x) = sin x, f′(x) = cos x."

#### 2.4 Example 5 — Differentiate y = sin(5x³ + 7x) two ways
**a) Composition of functions.** This is the layout the quiz later demands "as shown in class".
- Let f(x) = sin(x), g(x) = 5x³ + 7x, y = f(g(x)).
- f′(x) = cos x, g′(x) = 15x² + 7.
- y′ = f′(g(x)) · g′(x) = cos(5x³ + 7x) · (15x² + 7).
- ∴ y′ = cos(5x³ + 7x)(15x² + 7).

**b) Leibniz notation.** The inner function is written explicitly as the "denominator variable".
- dy/dx = d[sin(5x³+7x)] / d(5x³+7x) · d(5x³+7x)/dx = cos(5x³+7x) · (15x²+7).

**Conclusion (written in Leibniz form):** d[sin(f(x))]/dx = d[sin(f(x))]/d[f(x)] · d[f(x)]/dx.

#### 2.5 Example 6 — "Differentiate." (8 parts, answers only, mostly one or two lines each)
| Part | Function | Notes' solution |
|---|---|---|
| a | y = 7 sin x | y′ = 7 cos x |
| b | y = sin(5x + 4) | y′ = cos(5x+4)·5 = 5cos(5x+4) |
| c | y = 2 sin x cos x | Rewrite first with the **double-angle identity**: y = sin(2x), so y′ = 2cos(2x) |
| d | y = sin³(4x² − 7) | Rewrite as [sin(4x²−7)]³. y′ = 3sin²(4x²−7)·cos(4x²−7)·8x. The notes write the simplified form as "24 sin²(4x²−7)cos(4x²−7)", which **drops the x**. The correct answer is **24x sin²(4x²−7)cos(4x²−7)**. |
| e | y = 5 sin(eˣ) | y′ = 5cos(eˣ)·eˣ |
| f | y = sin(ln x) | y′ = cos(ln x)/x |
| g | y = sin x · ln x | Product rule: y′ = cos x ln x + sin x / x |
| h | y = 5 sin(e^{2x}) | y′ = 5cos(e^{2x})·2e^{2x}, left unsimplified (= 10e^{2x}cos(e^{2x})) |

Layout: start with "y′ =", write the factors in the order outer′ · inner′, with the inner derivative written last, then simplify by moving the coefficient to the front.

---

### Day 9 — "Derivative of the Cosine and Tangent Functions"

**Learning goals (implied):** derive d/dx cos x by two methods, derive d/dx tan x with the quotient rule, apply the chain, product and power rules with cos and tan, and summarise the "stuff" rules.

#### 2.6 "Cosine Function:" — 1. If f(x) = cos x, determine f′(x)
**Method 1, first principles.** This parallels the sine proof.
1. f′(x) = lim_{h→0} [cos(x+h) − cos x]/h
2. = lim [cos x cos h − sin x sin h − cos x]/h, by the compound angle formula.
3. = lim [cos x(cos h − 1) − sin x sin h]/h
4. = lim [cos x(cos h − 1)/h] − lim [sin x sin h/h]
5. = cos x · lim (cos h − 1)/h − sin x · lim (sin h/h)
6. = cos x · 0 − sin x · 1 = **−sin x**

**Method 2 ("Or"), from the Pythagorean identity using Leibniz chain notation.** This is a non-standard alternative and is worth flagging. Most textbooks use only first principles or a phase shift such as cos x = sin(π/2 − x).
1. sin²x + cos²x = 1.
2. Differentiate both sides: d[(sin²x)]/d(sin x) · d(sin x)/dx + d[(cos²x)]/d(cos x) · d(cos x)/dx = d(1)/dx.
3. This gives 2sin x · cos x + 2cos x · d(cos x)/dx = 0.
4. So 2cos x · d[(cos x)]/dx = −2sin x cos x.
5. d[(cos x)]/dx = −2sin x cos x / (2cos x) = **−sin x**.

This is effectively implicit-differentiation thinking, which comes before students formally meet that topic. The notes do not mention the cos x ≠ 0 restriction.

**Conclusion:** "IF f(x) = cos x, THEN f′(x) = −sin x", also written as df/dx = −sin x.

#### 2.7 Cosine 2. Differentiate y = cos(5x³ + 7x) two ways
This uses the same function as Example 5, so students see the parallel.
- **a) Composition:** let f(x) = cos x, g(x) = 5x³+7x, y = f(g(x)). Then f′(x) = −sin x, g′(x) = 15x²+7, and y′ = f′(g(x))·g′(x), so **y′ = −sin(5x³+7x)(15x²+7)**.
- **b) Leibniz:** dy/dx = d[cos(5x³+7x)]/d(5x³+7x) · d(5x³+7x)/dx = −sin(5x³+7x)(15x²+7).
- **Conclusion:** If y = cos(f(x)), y′ = −sin(f(x))·f′(x).

#### 2.8 Cosine 3. "Differentiate." (5 parts)
| Part | Function | Notes' solution |
|---|---|---|
| a | y = 8cos x | y′ = −8 sin x |
| b | y = 3cos(5x − 4) | y′ = −3sin(5x−4)·5 = −15 sin(5x−4) |
| c | y = 2 sin x cos x | Shown **two ways**. (i) Identity first: y = sin(2x), so y′ = 2cos(2x). (ii) "or" product rule: y′ = 2cos²x − 2sin²x = 2(cos²x − sin²x) = 2cos(2x), recognising the double angle at the end. |
| d | y = −3cos⁴(2x² − 7) | Power, then trig, then inner: y′ = −12cos³(2x²−7)·(−sin(2x²−7))·4x = **48x cos³(2x²−7) sin(2x²−7)** |
| d again ("try d) again using Leibniz Notation") | same | A **three-link Leibniz chain**: dy/dx = d[−3cos⁴(2x²−7)]/d[cos(2x²−7)] · d[cos(2x²−7)]/d(2x²−7) · d(2x²−7)/dx = −12cos³(2x²−7)·(−sin(2x²−7))·4x = 48x cos³(2x²−7)sin(2x²−7) |
| e | y = x cos(3x + 2) | Product and chain: y′ = cos(3x+2) − 3x sin(3x+2). The handwritten "2" in the first term looks like a "7", which is a slip. |

#### 2.9 "Tangent Function:" — If f(x) = tan x, determine f′(x)
The method is the **quotient rule**, not first principles.
1. f(x) = tan x = sin x / cos x
2. f′(x) = [(cos x)(cos x) − (sin x)(−sin x)] / cos²x
3. = (cos²x + sin²x)/cos²x
4. = 1/cos²x, by the Pythagorean identity
5. = **sec²x**

**Conclusion:** "IF f(x) = tan x, THEN f′(x) = sec²x."

#### 2.10 Tangent 1. Differentiate y = tan(5x³ + 7x) two ways
This uses the same inner function a third time.
- **a) Composition:** let f(x) = tan x, g(x) = 5x³+7x, y = f(g(x)). Then f′(x) = sec²x, g′(x) = 15x²+7, and y′ = f′(g(x))·g′(x) = **sec²(5x³+7x)·(15x²+7)**. The notes write "y =" here instead of "y′ =", which is a small slip.
- **b) Leibniz:** dy/dx = d[tan(5x³+7x)]/d(5x³+7x) · d(5x³+7x)/dx = sec²(5x³+7x)·(15x²+7).
- **Conclusion:** If y = tan(f(x)), y′ = sec²(f(x))·f′(x).

#### 2.11 Tangent 2. "Differentiate" (4 parts)
| Part | Function | Notes' solution |
|---|---|---|
| a | y = 2tan(3x² − 4) | y′ = 2sec²(3x²−4)·6x = 12x sec²(3x²−4) |
| b | y = sin(tan x) | y′ = cos(tan x)·sec²x (trig of trig) |
| c | y = x cos(sin x) | Product, then chain: y′ = cos(sin x) + x(−sin(sin x)·cos x) = cos(sin x) − x sin(sin x)(cos x) |
| d | y = tan⁸(5x⁴ − 7) | y′ = 8tan⁷(5x⁴−7)·sec²(5x⁴−7)·20x³ = 160x³ tan⁷(5x⁴−7) sec²(5x⁴−7) |

#### 2.12 "Summary of Derivatives of Trig Functions:"
This is the notes' own "stuff" mnemonic:
- d(sin(stuff))/dx = cos(stuff) · stuff′
- d(cos(stuff))/dx = −sin(stuff) · stuff′
- d(tan(stuff))/dx = sec²(stuff) · stuff′

#### Notation and conventions used throughout
- f′(x), y′, dy/dx, df/dx. Leibniz chain links are written as d[outer(inner)]/d(inner) with square brackets around the outer expression.
- lim with h→0, θ→0 or x→0 underneath.
- "∴" before conclusions.
- sin²x means (sin x)². Powers of trig are explicitly rewritten as [sin(…)]³ before differentiating (6d).
- Answers are left as products of factors, with light simplification: the coefficient moves to the front, and the x-factor moves to the front for 3d and 2d (tan). The notes do not require factoring.

#### Tips and warnings the notes call out
- **Radians!** This is stated explicitly for the calculator check.
- lim cosθ/θ does not exist, so it is "not very helpful". Only sinθ/θ → 1 and (cos x−1)/x → 0 are used.
- Simplify with identities **before** differentiating where possible. 2 sin x cos x becomes sin 2x, and the Pythagorean identity tidies tan′ and quotient results.
- For powers of trig (sinⁿ, cosⁿ, tanⁿ), apply the power rule first, then the trig derivative, then the inner derivative. Each link appears as its own factor.
- Every chain-rule example is shown in **both** composition and Leibniz form, and later assessments specify which one to use.

**Worked-example count in the notes:** 5 limits/theory items (basic limits 1–3, the aside, Example 4), 3 derivations (sin first principles, cos first principles plus the identity method, tan by quotient rule), 3 "two ways" chain examples (sin, cos and tan of 5x³+7x), and 8 + 5 (+1 Leibniz redo) + 4 = 18 drill parts. That is **≈ 29 worked items in total**.

---

## 3. Quiz analysis — "UNIT 5 QUIZ: Derivatives of Trig Functions"

- **Format:** 2 pages, **30 marks** total, **calculators not permitted**. No time is stated, there is no formula sheet, and **no achievement-chart categories (K/U, APP, TIPS, C) are labelled**.
- **Header instructions:** solutions should show "good mathematical form", and work must be shown for full marks.
- The questions are numbered 1–5, but there are **two questions labelled "5"**, so effectively there are 6 questions with 9 marked parts.

| # | Marks | Type | Paraphrased structure | Method shown (marked full) |
|---|---|---|---|---|
| 1 | 3 | Special trig limit | lim_{x→0} sin(ax)/(bx) with a=4, b=3. The instruction says a bare answer earns **zero**: "thorough justification" is required. | Multiply by a/a → sin(4x)/(4x) · 4/3. State "as x→0, 4x→0". Write the product of limits [lim_{4x→0} sin(4x)/(4x)]·[lim 4/3] = 1·4/3. Give the boxed ∴ statement **4/3**. |
| 2a | 4 | Chain rule with cos | A negative multiple of π times cos(quadratic) | y′ = π sin(3x²+x)(6x+1). The student wrote a product rule with the constant (0·cos(…) + …), which is not necessary. |
| 2b | **no mark circle visible** | Product rule + trig-of-trig | x · sin(tan x) | y′ = sin(tan x) + x sec²x cos(tan x). The other marks add up to exactly 30 without this part, so 2b seems not to have been scored separately. |
| 2c | 3 | Quotient rule + power of trig | cos²x over ln x | y′ = [−2cos x sin x ln x − cos²x/x]/(ln x)². Clearing the inner fraction gives (−2x cos x sin x ln x − cos²x)/[x(ln x)²]. |
| 2d | 3 | Negative power + trig + exponential + trig (4-layer chain) | [sin(e^{cos x})]⁻¹ | y′ = −[sin(e^{cos x})]⁻² · cos(e^{cos x}) · (−sin x e^{cos x}). This is rewritten as a fraction, cos(e^{cos x}) sin x e^{cos x} / [sin(e^{cos x})]². |
| 3 | 3 | Chain rule, **must use the composition-of-functions layout "as shown in class"** | sin(ln x), which is identical to notes 6f | let f(x)=sin x → f′(x)=cos x; let g(x)=ln x → g′(x)=1/x; let y=f(g(x)) → y′=f′(g(x))·g′(x); y′=cos(ln x)·1/x = cos(ln x)/x |
| 4 | 4 | Chain rule, **must use Leibniz notation** | cos(e^{linear}), with linear inner 5x+9 | A three-link chain: d[cos(e^{5x+9})]/d(e^{5x+9}) · d(e^{5x+9})/d(5x+9) · d(5x+9)/dx = −sin(e^{5x+9})·e^{5x+9}·5 = −5 sin(e^{5x+9}) e^{5x+9} |
| 5 | 4 | Evaluate f′(a) at a special angle, no calculator | √(sin 2x + cos 2x) at x = π | Rewrite as (…)^{1/2}. f′(x) = (2cos2x − 2sin2x)/[2(sin2x+cos2x)^{1/2}]. Substitute: (2·1 − 2·0)/(2(0+1)^{1/2}) = **1**. The student sketched the graphs of sin and cos on [0, 2π] to read exact values at 2π. |
| "5" (6) | 6 | Tangent line in **standard form** at a special angle | sin x/(1 + cos x) at x = π/3 | (i) Point: f(π/3) = (√3/2)/(3/2) = √3/3, using a 30-60-90 special triangle (1, √3, 2). (ii) Quotient rule: [cos x(1+cos x) − sin x(−sin x)]/(1+cos x)² = (cos x + 1)/(1+cos x)² = 1/(1+cos x), simplified with the **Pythagorean identity**. (iii) m = f′(π/3) = 2/3. (iv) Slope formula 2/3 = (y − √3/3)/(x − π/3), cross-multiply, clear fractions to get 6x − 9y − 2π + 3√3 = 0. (v) Concluding sentence naming the point. |

**Question-type mix:** 1 limit (10%), 5 pure differentiation parts (≈ 47–57%, depending on whether 2b counts), 1 evaluation at a point, and 1 tangent-line application (6 marks, the largest single item).

**What earns communication / "form" marks (inferred from instructions and the marked work):**
- Every step written as a vertical chain of "=" lines, with lim kept on every line until the limit is evaluated.
- Explicit justification for the substitution, e.g. "as x→0, 4x→0".
- Using the **prescribed layout** when the question names one (Q3 composition, Q4 Leibniz).
- Final answers boxed or introduced with ∴.
- A concluding sentence for the application question.
- Standard form means Ax + By + C = 0 with integer coefficients and exact radicals and π, not decimals.

**Exact values are essential**, since no calculators are allowed. The quiz uses special angles π/3 and π (2π), the special-triangle and graph methods, and exact radicals.

---

## 4. Prerequisites assumed

**From earlier MCV4U units:**
- Limits and limit laws, including the product of limits (Unit 1).
- The first-principles definition f′(x) = lim_{h→0} [f(x+h) − f(x)]/h (Unit 1/2). The site's existing video covers this.
- Power rule (existing video), product rule, quotient rule (existing video), and the chain rule in both "composition" f′(g(x))·g′(x) form and Leibniz form (Unit 2).
- Derivatives of eˣ, e^{kx} and ln x (earlier Unit 5 lessons). These appear inside the trig examples, e.g. sin(eˣ), sin(ln x), cos(e^{5x+9}), sin(e^{cos x}), and cos²x/ln x.
- Tangent line equation from a point and slope, written in standard form.

**From MHF4U (Advanced Functions):**
- Radian measure.
- Graphs of sin and cos.
- Exact values at special angles (special triangles, unit circle).
- The reciprocal function sec.
- The Pythagorean identity sin²x + cos²x = 1.
- **Compound angle formulas** sin(x+h) and cos(x+h), used in the first-principles proofs without being restated.
- The **double-angle formulas** sin 2x = 2 sin x cos x and cos 2x = cos²x − sin²x.

**Beyond, or at the edge of, the Ontario MCV4U expectations:**
- The curriculum expects students to determine the derivatives of sin x and cos x and apply them. It allows the derivatives to be justified graphically or with technology.
- The formal special-limit work is more than the minimum: evaluating lim (cos x − 1)/x by conjugates, quiz Q1's limit-evaluation question, and both first-principles proofs. It is standard in Nelson Calculus & Vectors 5.4, though.
- d/dx tan x = sec²x by the quotient rule is common in textbooks. The curriculum names only sin and cos explicitly.
- The cos x derivation from the Pythagorean identity is an idiosyncratic extra: implicit differentiation in disguise.
- No csc, sec or cot derivatives are taught. No inverse trig appears.

---

## 5. Practice-generator skills

| ID | Skill (problem type) | Difficulty (1–5) | Method to mirror exactly |
|---|---|---|---|
| T1 | Basic trig limits read from graphs (sin, cos → 0) and the numerical table for sinθ/θ | 1 | Read from the graph. Table of θ = 0.01, 0.001, … in **radians**. |
| T2 | Special limit lim_{x→0} sin(ax)/(bx), also with ax in the denominator or a constant multiple | 2–3 | Multiply by a/a, regroup as [sin(ax)/(ax)]·(a/b), state "as x→0, ax→0", give the product of limits = 1·a/b, and box it with ∴. A bare answer scores 0. |
| T3 | Conjugate limit lim (cos x − 1)/x and close variants | 3–4 | Multiply by (cos x+1)/(cos x+1), use 1 − cos²x = sin²x, split into lim(−1)·lim(sin x/x)·lim(sin x)·lim(1/(cos x+1)). |
| T4 | Prove d/dx sin x or d/dx cos x from first principles | 3–4 | Definition → compound angle → group (cos h − 1) → split the limits → pull out the x-terms → use the special limits 0 and 1. For cos, optionally the Pythagorean-identity Leibniz method. |
| T5 | Derive d/dx tan x | 2–3 | tan = sin/cos → quotient rule → Pythagorean identity → 1/cos²x = sec²x. |
| T6 | Constant multiple / linear inner: k·sin(ax+b), k·cos(ax+b), k·tan(ax+b) | 1–2 | Single-line answer, outer′·inner′, coefficient moved to the front (e.g. −15 sin(5x−4)). |
| T7 | Polynomial inner, **composition-of-functions layout** | 2 | "let f(x)=…, g(x)=…, y=f(g(x)); f′(x)=…, g′(x)=…; y′=f′(g(x))·g′(x) = …". The quiz awards marks for this exact layout. |
| T8 | Polynomial or exponential inner, **Leibniz layout**, including three-link chains | 2–4 | dy/dx = d[outer(inner)]/d(inner) · d(inner)/d(innermost) · d(innermost)/dx, then substitute each factor and simplify. |
| T9 | Powers of trig: sinⁿ(poly), cosⁿ(poly), tanⁿ(poly), including a negative coefficient | 3 | Rewrite as [trig(…)]ⁿ. Power rule, then trig derivative, then inner derivative. Multiply out the constants and move the x-factor to the front (e.g. 48x cos³(…) sin(…)). |
| T10 | Trig of exp or log: sin(eˣ), sin(ln x), cos(e^{ax+b}), sin(e^{2x}) | 2–3 | Chain rule. The ln x inner gives the "/x" form cos(ln x)/x. |
| T11 | Trig of trig: sin(tan x), cos(sin x), sin(e^{cos x}) | 3–4 | Nested chain, with each link as a separate factor. |
| T12 | Product rule with trig: x·trig(linear), sin x·ln x, x·sin(tan x), x·cos(sin x) | 2–4 | (first)′·second + first·(second)′, with the chain rule applied inside the second term. Answers do not need factoring. |
| T13 | Quotient rule with trig: cos²x/ln x, sin x/(1+cos x) | 3–4 | Quotient rule written as [num′·den − num·den′]·1/den² (the quiz style) or as a single fraction. Simplify with the Pythagorean identity and clear inner fractions. |
| T14 | Negative or fractional powers of trig expressions: [sin(…)]⁻¹, √(sin2x+cos2x) | 3–4 | Rewrite with an exponent, apply the power rule with the chain, then rewrite the negative or half power as a fraction or radical in the final answer. |
| T15 | Identity simplification first: 2 sin x cos x → sin 2x, or product rule then recognise cos 2x | 2–3 | Show both routes, as the notes do. |
| T16 | Evaluate f′(a) at a special angle (0, π/6, π/4, π/3, π/2, π, 2π) with no calculator | 3 | Differentiate fully first, then substitute and use exact values (special triangle or graph). Box the answer. |
| T17 | Tangent line in standard form at a special angle | 4 (worth ~6 marks) | Exact point → derivative (simplified) → slope m = f′(a) → slope formula m = (y − y₁)/(x − x₁) → clear fractions → Ax + By + C = 0 with exact radicals and π → concluding sentence. |

**Generator cautions:**
- Keep to sin, cos and tan only. Use exact special-angle values. Allow unsimplified-but-correct forms, since the quiz says "it is not necessary to factor final answers".
- Accept both 24x sin²(…)cos(…) and the equivalent unexpanded product. Do **not** reproduce the notes' missing-x typo in 6d.
