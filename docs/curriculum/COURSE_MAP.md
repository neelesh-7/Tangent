# Tangent: MCV4U Course Map (Units 1 to 5.5)

This is the course outline for Tangent's Calculus & Vectors course. It follows the shared Drive's units and the class notes' own lesson order ("MCV 4UI", headed "Unit N Day M"). It was built from the reader reports in this folder: `unit-1-derivatives.md` through `unit-5.5-trig-derivatives.md`, plus `extra-u1-notes-and-set-1.md`, `extra-set-2.md` and `extra-set-3-and-ap.md`.

Companion docs:
- `METHODS_AND_NOTATION.md`: how every solution is written.
- `TEST_FORMAT.md`: how tests and quizzes are built.
- `RECORDING_PLAN.md`: the videos the teacher needs to record.

## How to read this map

- **Lesson titles** are the notes' handout headings, cleaned up. The "Day" column gives the class day the notes label it with.
- **Video**:
  - **REC** means one of the 14 recorded videos covers the lesson (all 14 are on the site). Its method is authoritative for that lesson.
  - **REC + add-on** means the existing video covers the core, but the class teaches or tests something extra. That extra needs a short add-on video.
  - **NEEDS RECORDING** means there is no video yet.
- **Skills** are problem types for the practice and quiz generators. The ids follow the site's existing pattern, `mcv4u.<lesson-slug>.<skill>`. Ids marked *(existing)* were already built on Nov 4; the other ids are the Nov 4 proposals. The skills built since then follow each lesson's video and are in `site/src/content/mcv4u/skills/`.
- **Difficulty** uses the site generators' **1–3 scale**:
  - **d1**: routine, one idea, clean numbers.
  - **d2**: a typical unit-test item.
  - **d3**: the hardest test-level item (multi-rule, proof, or several steps).

  The reader reports used 1–5. They map as 1–2 → d1, 3 → d2, 4–5 → d3.
- **[EXT]** means the topic goes beyond the 2007 Ontario MCV4U expectations, but this teacher teaches and tests it. Keep it in the course and show an "extension" tag.
- **Required layout** means a unit test names the method ("as demonstrated in class") and deducts marks for any other format. The generator's worked solution must use that layout. See `METHODS_AND_NOTATION.md`.

## What changes from the current `course.ts`

Done on Nov 4: `site/src/content/mcv4u/course.ts` now follows the Drive's units in this map. This section is kept as the record of the move. The outline before it, `course.ts` on Nov 4, followed Nelson's order. The Drive's units are grouped differently:

| Site unit before the move | Where it goes in the Drive structure |
|---|---|
| U1 Limits & First Principles (conjugate, slope of tangent, limits, 0/0 limits, continuity, first principles) | **Drive Unit 1 "Derivatives"**, which also contains *all* the derivative rules. Only first principles, differentiability and limit laws have Drive sources. "Rationalizing with the Conjugate", "Limits in Indeterminate Form" and "Continuity" have no Drive lesson; move them to the optional refreshers at the end of this file. |
| U2 Derivative Rules (power, product, quotient, chain, combining) | Merged into **Drive Unit 1**, with the chain rule split into the notes' four lessons. |
| U3 Applications (velocity, rates in context, extreme values, optimization) | Split. Velocity and higher derivatives go to **Drive Unit 2** (with implicit differentiation and related rates). Extreme values and optimization go to **Drive Unit 4**. |
| U4 Curve Sketching | **Drive Unit 5** |
| U5 Exponential & Trig Derivatives | Split into **Drive Unit 3** (exponential & log) and **Drive Unit 5.5** (trig) |
| U6 Vectors, U7 Lines & Planes | **Units 6–9**, coming later |

The recorded lessons can keep their ids (`mcv4u.u1.first-principles`, `mcv4u.u2.power-rule`, `mcv4u.u2.quotient-rule`) even though power and quotient now sit in Unit 1. Ids are progress keys, so changing them would lose students' progress. If ids must match unit numbers, add a migration map instead.

**Totals** (refreshed for the 14 lessons on the site):
- 6 units and **40 lessons** in this map. `course.ts` has **39**: its one Chain Rule lesson covers lessons 9 and 11 of Unit 1 (the teacher teaches the f and g layout and the power case together, and says the power case is the only one used in this unit).
- **14 lessons are published**, covering 15 lessons of this map: Unit 1 lessons 1, 4, 6, 7, 9 and 11; Unit 2 lessons 1, 3, 4, 6 and 7; Unit 3 lessons 1 to 4. **25 need recording**: the `soon(...)` entries in `course.ts`.
- The recorded lessons have **5 add-ons** still to record: V02, V06, V09, V11 and V20.
- See `RECORDING_PLAN.md` for the full list of **48 videos**: 15 covered by the 14 recorded videos, 33 still to record.

---

## Unit 1: Derivatives

Drive folder "1. Derivatives". Test: "Unit 1 Test – Derivatives", 50 marks, **no calculator**.

The notes start at Day 2. Day 1 (first principles) was taught but not scanned. It is reconstructed here from the Day-1 homework references, the Day-1 notation fragment in the second U1 copy, and the questions in the test.

| # | Lesson | Day | Goal (one line) | Video |
|---|---|---|---|---|
| 1 | The Derivative from First Principles | 1 *(not in Drive)* | Find f′(x) from the limit definition, using the h-form, for polynomials, square roots and simple rational functions, and state domains. | **REC: first-principles**, plus add-on (rational functions and domain) |
| 2 | Differentiability | 2 (untitled page) | Use a graph to decide where f is not differentiable (cusp/corner, jump, hole), and say why using "a unique tangent does not exist". | NEEDS RECORDING |
| 3 | Limit Laws [EXT: formal laws] | 2 | Evaluate a limit one numbered law per line, and recognise when a law can't be used. | NEEDS RECORDING |
| 4 | Basic Differentiation Rules | 3 | Constant, power, constant-multiple and sum/difference rules, with radicals rewritten as powers and positive-exponent answers. | **REC: power-rule**, plus add-on (rule proofs, constants, simplify/expand first) |
| 5 | Equations of Tangents | 4 | Find a tangent line in standard form Ax + By + C = 0 from the slope formula, and find points with a given slope. | NEEDS RECORDING |
| 6 | The Product Rule | 5 | Differentiate products (including three factors and abstract g(x)), prove the rule, and use it for tangents. | **REC: product-rule** (two-factor products only), plus add-on (proof, extended rule: V09) |
| 7 | The Quotient Rule | 6 | Differentiate quotients with (f′g − fg′)/g², prove the rule via the product rule, and find tangents and horizontal tangents. | **REC: quotient-rule**, plus add-on (proof, tangents) |
| 8 | Composite Functions | 7 | Write y as f(g(x)) by choosing an easy outer and inner function. | NEEDS RECORDING |
| 9 | The Chain Rule (Part I: function notation) | 7 | Apply h′(x) = f′[g(x)]·g′(x) in the required "let f, let g" layout. | **REC: chain-rule** (one video with lesson 11) |
| 10 | The Chain Rule Part II: Leibniz Notation | 8 | Write the chain rule as d(outer)/d(inner)·d(inner)/dx, with the inner written out (the required test layout). | NEEDS RECORDING |
| 11 | Chain Rule with Power Rule | 8 | Use the n[f(x)]ⁿ⁻¹·f′(x) shortcut under the three instruction modes, including products of powers. | **REC: chain-rule** (one video with lesson 9; the shortcut only, no instruction modes or products of powers) |
| 12 | The Chain Rule Part III: Combining the Rules | 9 | Combine the product, quotient and chain rules, then factor out lowest powers for a fully factored answer. | NEEDS RECORDING |

**Skills**

**U1 L1 The Derivative from First Principles**
- `mcv4u.first-principles.fxh` *(existing)*: build and expand f(x+h). d1
- `mcv4u.first-principles.poly-derivative` *(existing)*: quadratic or cubic polynomial. d1–2
- `mcv4u.first-principles.root-derivative` *(existing)*: c·√(ax + b), using the conjugate. d1–2
- `mcv4u.first-principles.slope-at-point` *(existing)*: f′(a) from the general derivative. d1–2
- `mcv4u.first-principles.error-analysis` *(existing)*: find the line where a solution goes wrong. d1–2
- `mcv4u.first-principles.notation` *(existing)*: lim on every line; when h = 0 may be substituted. d1–3
- `mcv4u.first-principles.rational-derivative` (new): k/(x − a) or k/(bx + c). Write [f(x+h) − f(x)]·(1/h), take a common denominator, and the numerator collapses to a multiple of h. d2–3
- `mcv4u.first-principles.domain` (new): domain of a·√(x − b) (≥) or c/√(x + d) (>), in set-builder notation. d1
- `mcv4u.first-principles.recognise-limit` (new): recognise lim_{h→0}[f(a+h) − f(a)]/h as f′(a) and evaluate it. d2. Seen on the Set 3 and AP tests.

**U1 L2 Differentiability**
- `mcv4u.differentiability.from-graph`: three graph types: a V-shaped graph with its vertex on a lattice point, a jump from a piecewise-linear function, and a hole. Ask about one x on a straight piece and one x at the feature. d1–2
- `mcv4u.differentiability.explain`: a two-sentence explanation using "a unique tangent exists / does not exist" and "cusp (corner)" / "discontinuity", ending "∴ (not) differentiable at x = a". d1–2
- `mcv4u.differentiability.reasons`: give two distinct reasons a function that is discontinuous at a is not differentiable there. A cusp is *not* a discontinuity reason. d2

**U1 L3 Limit Laws**
- `mcv4u.limit-laws.polynomial`: sum, constant-multiple and power laws, then substitute (Laws 1 and 2). d1
- `mcv4u.limit-laws.product-quotient`: product law, then quotient law (after checking that the denominator's limit is not 0). d2
- `mcv4u.limit-laws.root`: Law 8 on √(polynomial) and on a quotient containing a root. d2
- `mcv4u.limit-laws.dne`: the denominator → 0 while the numerator does not. Check the denominator first, refuse Law 6, use one-sided behaviour, and conclude "LHL ≠ RHL ∴ DNE". d2–3

**U1 L4 Basic Differentiation Rules**
- `mcv4u.power-rule.basic-polynomial` *(existing)*. d1–2
- `mcv4u.power-rule.negative-exponents` *(existing)*. d1–2
- `mcv4u.power-rule.roots` *(existing)*. d1–2
- `mcv4u.power-rule.mixed` *(existing)*. d2
- `mcv4u.power-rule.tangent-slope` *(existing)*: re-point part (b) to the class's standard-form method. See METHODS §9.
- `mcv4u.power-rule.error-analysis` *(existing)*.
- `mcv4u.power-rule.notation` *(existing)*.
- `mcv4u.power-rule.positive-exponent-final` (new): the final answer with positive exponents, in radical form where natural, e.g. 2/∜(x³). d1–2
- `mcv4u.power-rule.constant-trap` (new): constants that look like functions, such as k√19, π², 2/3 and ln 5. d1
- `mcv4u.power-rule.simplify-first` (new): simplify (ax^m)^n or expand (ax + b)² before differentiating, because the chain rule has not been taught yet. d1–2
- `mcv4u.power-rule.other-variables` (new): h(t), G(x), s(t). d1
- `mcv4u.basic-rules.proof` (new) [EXT]: prove the constant-multiple rule (cite Law 3) or the sum rule (cite Law 4) from first principles. d3

**U1 L5 Equations of Tangents**
- `mcv4u.tangents.line-at-x`: polynomial or root function. Steps: f′(x), f′(a), f(a), slope formula, then **Ax + By + C = 0** with integer coefficients. d1–2
- `mcv4u.tangents.slope-given`: points where the tangent has slope m. Include cases with 0, 1 and 2 solutions (discriminant), and exact fractional y-values such as 149/27. d2–3
- `mcv4u.tangents.parallel-to-line`: the tangent is parallel to a given line, so read off its slope first. d2
- `mcv4u.tangents.horizontal`: set f′(x) = 0, factor out the GCF, then factor the trinomial. Give x-values or points as asked. d1–2
- `mcv4u.tangents.standard-form` (communication): rearrange a slope and point into standard form. d1

**U1 L6 The Product Rule**
- `mcv4u.product-rule.poly-times-poly`: expand and collect. d1–2
- `mcv4u.product-rule.root-times-poly`: rational exponents in the answer. d2
- `mcv4u.product-rule.as-written`: the instruction "do NOT rewrite before differentiating", with negative-exponent factors and a positive-exponent final answer. d2
- `mcv4u.product-rule.tangent`: substitute x = a into the unexpanded derivative, then give standard form. d2–3
- `mcv4u.product-rule.extended`: three factors with f′gh + fg′h + fgh′, including evaluating f′(a) without expanding first. d2–3
- `mcv4u.product-rule.abstract`: xⁿ·g(x) and (ax + b)·k(x), factored as x³[4g(x) + xg′(x)]. Rename helper letters so they don't clash with the given ones. d2
- `mcv4u.product-rule.error-analysis`: catalogued slips (f′g′, one term only, sign slips). d1–2
- `mcv4u.product-rule.proof` [EXT]: "adding zero" (subtract and add f(x)g(x+h)), cite Laws 4 and 5, and use the **letters given**. d3
- `mcv4u.product-rule.reasoning` [EXT]: f(x) = xⁿ·g(x) where g is only *continuous*. Show the value of f′(0) by first principles. d3

**U1 L7 The Quotient Rule**
- `mcv4u.quotient-rule.linear-over-quadratic` *(existing)*. d1
- `mcv4u.quotient-rule.differentiate` *(existing)*. d2–3
- `mcv4u.quotient-rule.tangent-slope` *(existing)*: re-point part (b) to standard form.
- `mcv4u.quotient-rule.error-analysis` *(existing)*.
- `mcv4u.quotient-rule.simplify` *(existing)*.
- `mcv4u.quotient-rule.notation` *(existing)*.
- `mcv4u.quotient-rule.horizontal-tangents` (new): factor any common factor out of the numerator, set the numerator = 0, then find the point. d2–3
- `mcv4u.quotient-rule.abstract` (new): xⁿ/g(x), factored as x³[4g(x) − xg′(x)]/[g(x)]². d2
- `mcv4u.quotient-rule.tangent-standard-form` (new). d2–3
- `mcv4u.quotient-rule.proof-via-product` (new) [EXT]: a = b/c, so a·c = b. Apply the product rule, isolate a′, substitute a = b/c, and use a common denominator. Use the **given letters**. 5 marks on the test. d3

**U1 L8 Composite Functions**
- `mcv4u.composite.decompose`: choose an outer power, root or k/x and an inner polynomial, then verify by writing f(inner). d1
- `mcv4u.composite.evaluate`: compute f(g(x)) and g(f(x)), and show that the order matters. d1

**U1 L9 The Chain Rule (Part I)**
- `mcv4u.chain-rule.composite-layout`: a power, root or reciprocal of a polynomial. **Required layout:** f, f′, g, g′, **f′[g(x)] on its own line**, then h′ = f′[g(x)]·g′(x). d1–2
- `mcv4u.chain-rule.composite-layout-factored`: same layout, with a factored final answer such as 3(6x − 5)/(4(…)^{1/4}). d2
- `mcv4u.chain-rule.helper-letters`: the question's function is named f or g, so pick non-clashing helper letters. d1
- `mcv4u.chain-rule.from-table`: h′(a) = f′(g(a))·g′(a) from a table of values. d2
- `mcv4u.chain-rule.error-analysis`: forgotten inner derivative, exponent not reduced, inner replaced by its derivative. d1–2

**U1 L10 The Chain Rule Part II: Leibniz Notation**
- `mcv4u.chain-rule.leibniz-layout`: d[(inner)ⁿ]/d(inner) · d(inner)/dx, with the inner written in full and no u. d1–2
- `mcv4u.chain-rule.leibniz-gcf`: factor the numeric GCF out of the inner derivative, e.g. 15x² + 3 = 3(5x² + 1). d2
- `mcv4u.chain-rule.u-substitution`: the u-version, shown once and not used on tests. d1

**U1 L11 Chain Rule with Power Rule**
- `mcv4u.chain-rule.power-chain`: n[f(x)]ⁿ⁻¹·f′(x) in one line, for roots and reciprocals of polynomials, with a positive-exponent final answer. d1–2
- `mcv4u.chain-rule.instruction-modes`: "do not show Leibniz", "show the Leibniz step" or "do not simplify". d1–2
- `mcv4u.chain-rule.product-of-powers`: (ax + b)ᵐ(cx + d)ⁿ with Leibniz on both factors. Factor out each base at its lowest power, then simplify the bracket. d2–3

**U1 L12 The Chain Rule Part III: Combining the Rules**
- `mcv4u.combining.product-chain`: e.g. (poly)ᵐ(poly)ⁿ, fully factored. d2–3
- `mcv4u.combining.quotient-chain`: (poly)ⁿ/(linear). d2–3
- `mcv4u.combining.chain-of-quotient`: [(ax + b)/(cx + d)]ⁿ. d2–3
- `mcv4u.combining.three-ways`: the same function by the quotient rule, a negative-exponent product, and chain-of-quotient. Factor out the **most negative** power. d3
- `mcv4u.combining.leibniz-after`: write the separate Leibniz version after differentiating in prime notation. d2
- `mcv4u.combining.abstract-nested` [EXT]: f([h(ax + b)]ⁿ) or h(f[x + g(x)]), one Leibniz factor per layer. d3

---

## Unit 2: Derivative Applications

Drive folder "2. Related Rates". Test: "Unit 2 Test – Derivative Applications", 50 marks, **no calculator**.

| # | Lesson | Day | Goal | Video |
|---|---|---|---|---|
| 1 | Second Derivatives & Higher-Order Derivatives | 1 | Use the notation for f″, y⁽³⁾ and so on, and differentiate repeatedly with positive-exponent answers. | **REC: higher-order-derivatives** |
| 2 | Velocity and Acceleration | 1 | Use v = s′ and a = v′ = s″, maximum height, velocity at a given height, and when v > 0 on a domain. | NEEDS RECORDING |
| 3 | Implicit Differentiation [EXT] | 2 | Differentiate implicitly in the required Leibniz layout, then find slopes, tangents and second derivatives. | **REC: implicit-differentiation**, plus add-on (second derivatives: V20) |
| 4 | Related Rates – Part I: Circles, Spheres, Squares [EXT] | 3 | Relate rates through time with the chain rule, in the Find/Given template. | **REC: related-rates-spheres** (the balloon; no circles or squares) |
| 5 | Related Rates – Part II: Spheres, Cylinders, Prisms [EXT] | 4 | Find instant values from V or from elapsed time. Use the product rule when two dimensions change, and spot what is constant. | NEEDS RECORDING |
| 6 | Related Rates – Part III: Cartesian Problems [EXT] | 5 | Ladders and moving objects with signed positions and rates (south and west are negative). | **REC: related-rates-cartesian** (two cars; no ladder) |
| 7 | Related Rates – Part IV: Similar Triangles and Cones [EXT] | 6 | Eliminate r with similar triangles before differentiating. | **REC: related-rates-cones** (the conical tank, two ways) |
| 8 | Related Rates – Recap: the 6-Step Strategy [EXT] | 7 | Choose the formula and the constants yourself, and never substitute a changing value before differentiating. | NEEDS RECORDING |

**Skills**

**U2 L1 Second Derivatives & Higher-Order Derivatives**
- `mcv4u.higher-derivatives.poly`: d²y/dx² and f″(a) for polynomials. d1
- `mcv4u.higher-derivatives.radical`: a polynomial plus or times √x. Use rational exponents, **combine like terms**, and give positive exponents. d2
- `mcv4u.higher-derivatives.quotient`: (ax + b)/(cx). The quotient rule or rewriting both work, and the answer looks like k/x³. d2
- `mcv4u.higher-derivatives.third-and-notation`: y‴ and y⁽³⁾ (the brackets are required). d1
- `mcv4u.higher-derivatives.nth-pattern`: the nth derivative of xⁿ (n!) and the (n+1)th derivative (0). d2–3. Seen on other tests.

**U2 L2 Velocity and Acceleration**
- `mcv4u.motion.v-and-a`: v(t) and a(t) from a cubic or quadratic s(t). d1
- `mcv4u.motion.projectile`: s = −5t² + bt + c. Find the maximum height (v = 0, then evaluate s) and the velocity at a given height (reject t = 0 as inadmissible and keep the sign). d2
- `mcv4u.motion.velocity-sign`: when v > 0 on a closed domain. Factor, reject zeros outside the domain, **use a sign chart or test values**, and give an interval within the domain. d2–3
- `mcv4u.motion.analysis`: at rest, direction at time t, speeding up or slowing down (compare the signs of v and a), and total distance (sum of |Δs| between turning times). d2–3. Seen on other tests.

**U2 L3 Implicit Differentiation**
- `mcv4u.implicit.classify`: explicit or implicit. d1
- `mcv4u.implicit.dydx`: sums, products (x²y, y²x, x³y²) and radicals (√x + √y). **Required layout:** Leibniz term by term, d(term)/dy·dy/dx. d1–3
- `mcv4u.implicit.slope-at-point`: solve for dy/dx in general, then substitute. d2
- `mcv4u.implicit.tangent`: an ellipse or radical curve, with the answer in standard form. d2–3
- `mcv4u.implicit.second-derivative`: d²y/dx² for a circle or ellipse in x and y only, substituting the original equation at the end. d3. **On the test, not in the notes.**

**U2 L4 Related Rates – Part I**
*(On the site: the balloon video teaches the sphere's surface area only, so its lesson practices that (`mcv4u.related-rates.sphere-surface-area`) and holds back circles, squares and volumes (`circle-square-area`, `sphere-cube-volume`) until a video teaches them.)*
- `mcv4u.related-rates.circle`: dA/dt given dr/dt at a given r, a given A, or a given time (r = r₀ + rate·t). d1–2
- `mcv4u.related-rates.sphere-volume`: inflating or deflating (deflating means dV/dt < 0). d2
- `mcv4u.related-rates.square-or-sphere-sa`: A = s² and SA = 4πr². d1–2
- `mcv4u.related-rates.template` (communication): fill in Determine/Given/equation/∴ for a given scenario. d1

**U2 L5 Related Rates – Part II**
- `mcv4u.related-rates.sphere-from-v-or-time`: r from V = (4/3)πr³ or from V = V₀ + (dV/dt)t, choosing V values with integer r. d2
- `mcv4u.related-rates.cylinder-constant-radius`: draining or filling, with distractor dimensions. Substitute r first, or use the product rule with dr/dt = 0. d2
- `mcv4u.related-rates.rectangle-prism`: A = lw or V = lwh with several changing dimensions (product or extended product rule). d2–3

**U2 L6 Related Rates – Part III**
- `mcv4u.related-rates.ladder`: x² + y² = c² with constant c. Reject the negative root, and the answer may be a surd. d2–3. *(Built, but held back until a video teaches it: the recorded video is two cars only, so its lesson lists the ladder in `heldBackSkills`.)*
- `mcv4u.related-rates.two-objects`: perpendicular motion, a staggered start, or one object crossing the other's start line. Use signed positions x = x₀ + (dx/dt)t, Pythagorean triples, and x·x′ + y·y′ = c·c′. d3

**U2 L7 Related Rates – Part IV**
- `mcv4u.related-rates.cone-proportional`: h = k·r or h = the diameter, giving V = c·h³. Answers look like 9/(5π). d2
- `mcv4u.related-rates.cone-similar-triangles`: a tank with a given depth and top radius. Give an AA~ proof on nested triangles, r = (R/H)h, and "don't substitute r: not constant". d3
- `mcv4u.related-rates.shadow`: a lamp post, a person and a shadow (similar triangles, with a distractor distance). d3. Seen on other tests.

**U2 L8 Related Rates – Recap**
- `mcv4u.related-rates.mixed`: pick the formula, list the constants, then solve. d2–3
- `mcv4u.related-rates.cylinder-constant-volume`: dV/dt = 0, so the full product rule gives one signed rate in terms of the other. d3
- `mcv4u.related-rates.error-spot`: spot the error where a changing value was substituted before differentiating. d2

---

## Unit 3: Derivatives of Exponential & Logarithmic Functions

Drive folder "3. Derivatives of Logarithmic Functions". The notes and the test cover **both** exponentials and logarithms. Test: "Unit 3 Test: Derivatives of Exponential and Logarithmic Functions", 50 marks, **no calculator**.

| # | Lesson | Day | Goal | Video |
|---|---|---|---|---|
| 1 | The Number e (with Background) | 1 | See that eˣ is its own derivative (numerically, no proof), and differentiate e^{g(x)} in both chain-rule layouts. | **REC: the-number-e** (the rule is stated, not shown) |
| 2 | The Natural Logarithm and Its Derivative [EXT: ln derivative] | 2 | Define ln x as the inverse of eˣ, prove d/dx ln x = 1/x implicitly, use stuff′/stuff, and simplify with log laws first. | **REC: natural-logarithm** (the rule is stated, not proved; no inverse or log laws) |
| 3 | Derivative of the Exponential Function (bˣ) | 3 | Derive d/dx bˣ = bˣ ln b by taking ln of both sides, then apply it to b^{g(x)} and to products. | **REC: derivative-of-a-to-the-x** |
| 4 | Derivative of the Logarithmic Function (log_b x) [EXT] | 4 | Derive 1/(x ln b) three ways, differentiate log_b(g(x)), evaluate f′(a) exactly, and find tangents in standard form. | **REC: derivative-of-log-a** |
| 5 | Exponential & Logarithmic Derivatives: Recap [EXT: implicit] | 5 | Compare routes with and without log laws, apply implicit differentiation with exponentials and logs, and practice the test's application types. | NEEDS RECORDING (two videos) |

**Skills**

**U3 L1 The Number e**
- `mcv4u.exp-log.e-concept`: a table of eˣ slopes, and compound interest → (1 + 1/n)ⁿ → e. d1. Concept only.
- `mcv4u.exp-log.exp-chain`: e^{g(x)} in the composition and Leibniz layouts, coefficient first, e.g. 12x³e^{x⁴}. d1–2
- `mcv4u.exp-log.exp-product`: xⁿe^{kx} with a factored answer, e.g. 5x²e^{2x}(3 + 2x). d2

**U3 L2 The Natural Logarithm and Its Derivative**
- `mcv4u.exp-log.log-evaluate`: ln 1ᵏ, ln eᵏ, ln(e·ⁿ√e) and log_b(bᵏ), without differentiating. d1
- `mcv4u.exp-log.ln-chain`: ln(g(x)), including the ln(kx) → 1/x trap and ln(x² + eˣ). d1–2
- `mcv4u.exp-log.ln-constant-trap`: ln e and ln 5 are constants. d1
- `mcv4u.exp-log.log-laws-first`: ln of quotients, products, powers and roots. Expand, differentiate, then combine into a single factored fraction. d2–3
- `mcv4u.exp-log.ln-quotient`: (ln xⁿ)/(kx) with the quotient rule. d2–3
- `mcv4u.exp-log.ln-proof` [EXT]: from e^y = x by implicit differentiation. The notes flag it "may be on the test". d3

**U3 L3 Derivative of the Exponential Function (bˣ)**
- `mcv4u.exp-log.bx-chain`: b^{g(x)}, including b^{ln x} and b^{ln x²}. The final answer puts the constant first, e.g. 2(ln 8)8^{2x−3}. d1–2
- `mcv4u.exp-log.bx-composition-layout`: the **required** composition layout for b^{linear}. d2
- `mcv4u.exp-log.bx-product`: bˣ·ln x as a single fraction. d2–3
- `mcv4u.exp-log.bx-derivation` [EXT]: take ln of both sides, then differentiate implicitly. The notes say it is "fair for test". d3

**U3 L4 Derivative of the Logarithmic Function (log_b x)**
- `mcv4u.exp-log.logb-chain`: log_b(g(x)), and base-10 "log" → ln 10. d1–2
- `mcv4u.exp-log.logb-leibniz-factored`: the **required** Leibniz layout, with a factored numerator, e.g. 2(3x + 1)/((…) ln 5). d2
- `mcv4u.exp-log.logb-power-inside`: log_b(linear)ⁿ, by a triple chain or by the power law. d2
- `mcv4u.exp-log.natural-logs-only`: bˣ·log_b(kx), using change of base and a single factored fraction. d3
- `mcv4u.exp-log.derivative-at-point`: simplify with log laws first, then evaluate exactly, e.g. (18 ln 2 + 2)/ln 2. d3
- `mcv4u.exp-log.tangent`: a tangent line in standard form whose coefficients may contain e or ln b. d2–3
- `mcv4u.exp-log.logb-three-methods` [EXT]: derive 1/(x ln b) three ways. d3

**U3 L5 Recap**
- `mcv4u.exp-log.two-routes`: the same derivative with and without log laws. d2–3
- `mcv4u.exp-log.implicit`: bˣ + c^y = yⁿ, e^{xy} = x + y, log_b(xy) = eˣ, all in the Leibniz layout. For log_b(xy), show both methods. d2–3
- `mcv4u.exp-log.second-derivative`: e^{kx}(linear), factoring e^{kx} after each step. d2–3
- `mcv4u.exp-log.horizontal-tangents`: x(ln x)ⁿ or xⁿ ln x. Factor, solve ln x = c → x = e^c, and reject x-values outside the domain. d3
- `mcv4u.exp-log.motion`: s(t) with an e^{−t/k} term, giving v(t₀) exactly with units. d2
- `mcv4u.exp-log.show-that`: e.g. y = Ae^{kx} + Be^{−kx} satisfies y″ = k²y. d2–3
- `mcv4u.exp-log.growth-rate`: V = V₀·b^{t/k}, giving V′(t) with units ($/year). d2. Seen on Set 3.

---

## Unit 4: Optimization

Drive folder "4. Optimization". Test: "Unit 4 Test: Optimization", 50 marks, **calculator allowed**.

| # | Lesson | Day | Goal | Video |
|---|---|---|---|---|
| 1 | Absolute Maximum/Minimum Values on an Interval | 1 | Find critical numbers, then the absolute max/min on [a, b] by testing the critical values and the endpoints. | NEEDS RECORDING |
| 2 | Steps to Solving Optimization Problems: Maximizing Area | 2 | Work through the 8-step template on fencing and pen problems. | NEEDS RECORDING |
| 3 | Max Volume / Min Surface Area | 3 | Solve an open box from a sheet (exact radicals) and a can or cylinder with "at least" constraints. | NEEDS RECORDING |
| 4 | Optimization Involving Exponential Functions | 4 | Handle exponential models (factor out e^{…}) and open domains, where test values stand in for endpoints. | NEEDS RECORDING |
| 5 | Minimize Cost / Distance / Time | 5 | Solve Pythagorean radical cost and time problems by squaring both sides, then convert the answer to what was asked. Also covers set-up-only questions. | NEEDS RECORDING (plus set-up add-on) |

**Skills**

**U4 L1 Absolute Maximum/Minimum Values on an Interval**
- `mcv4u.extrema.from-graph`: local vs absolute values on a closed domain, where the absolute extremum may sit at an endpoint. d1
- `mcv4u.extrema.critical-numbers`: f′(c) = 0 (polynomial), and f′ undefined (rational or radical). d1–2
- `mcv4u.extrema.closed-interval`: a cubic or quartic on [a, b]. Mark outside roots "inadmissible", use exact fractions at fractional endpoints, and handle ties. d1–2
- `mcv4u.extrema.closed-interval-advanced`: a rational or exponential function on [a, b]. d2–3. Seen on other tests.
- `mcv4u.extrema.rate-interpretation`: P′(a) for a logistic or exponential model, to 1 d.p., with an interpretation sentence **with units** ("% per hour"). d2

**U4 L2 Steps to Solving Optimization Problems: Maximizing Area**
- `mcv4u.optimization.fence-one-side-free`: a river or wall side. d1–2
- `mcv4u.optimization.pens-grid`: an m × n grid or unequal pens. Count every fence segment and keep exact fractional answers. d2–3
- `mcv4u.optimization.checklist`: find what's missing from a given solution, against the 8-item checklist. d1

**U4 L3 Max Volume / Min Surface Area**
- `mcv4u.optimization.open-box`: V(x) = (L − 2x)(W − 2x)x, expanded, with x ∈ (0, W/2). Use the quadratic formula for an exact radical and give all three dimensions. d2–3
- `mcv4u.optimization.can`: minimum SA for a fixed V or maximum V for a fixed SA. "At least" constraints give a **closed** interval. Answers to 1 d.p. d2–3

**U4 L4 Optimization Involving Exponential Functions**
- `mcv4u.optimization.exp-monotonic`: an investment A(t) with no critical values, so the extrema are at the endpoints. d1–2
- `mcv4u.optimization.exp-product`: t·e^{−t/k}. Factor out e^{…} and note that "e^{…} = 0 has no solution". d2–3
- `mcv4u.optimization.open-domain`: a closed box with two material costs, s ∈ (0, ∞). **Choose test values** (e.g. 1 and 100) as stand-in endpoints. d2–3

**U4 L5 Minimize Cost / Distance / Time**
- `mcv4u.optimization.cable-cost`: water then land, y = √(x² + d²). Square both sides and reject the negative root. d3
- `mcv4u.optimization.row-then-run`: time = distance ÷ speed (with a units check). Convert x into the distance asked for. d3
- `mcv4u.optimization.setup-only`: an open box, a cylinder with fixed SA, a wire cut into two shapes, or fencing. Give let statements, a diagram, restrictions and the **one-variable objective, expanded**, then STOP. d2

---

## Unit 5: Curve Sketching

Drive folder "5. Curve Sketching". Test: "Unit 5 Test – Curve Sketching", 50 marks, **calculator allowed**.

| # | Lesson | Day | Goal | Video |
|---|---|---|---|---|
| 1 | Increasing & Decreasing Functions | 1 | Link the sign of f′ to rising and falling intervals. | NEEDS RECORDING (shared with L2) |
| 2 | First Derivative Test for Local Extrema | 1 | Find critical numbers (including VA and hole x-values), classify them on a sign line, and state intervals. | NEEDS RECORDING |
| 3 | Concavity and Points of Inflection | 2 | Use the sign of f″ for concavity, and find a POI only where f″ changes sign. | NEEDS RECORDING |
| 4 | Second Derivative Test for Local Extrema | 2 | Classify critical points with f″(c). When f″(c) = 0 the test is inconclusive, so fall back to the first derivative test. | NEEDS RECORDING |
| 5 | Sketching Polynomial Functions | 3 | Work through the full checklist: intercepts (factor theorem and long division), both sign lines, and a labelled sketch. | NEEDS RECORDING |
| 6 | Holes and Asymptotes [EXT: LOA] | 4 | Find VAs, holes (from cancelled factors), HA from degree rules, the LOA by long division, and whether the curve crosses an asymptote. | NEEDS RECORDING |
| 7 | Sketching Rational Functions [EXT] | 4 | Sketch from f, given f′ and f″, with VAs on both sign lines. A concavity change at a VA is not a POI. | NEEDS RECORDING |
| 8 | Sketching More Rational Functions [EXT] | 5 | Sketch rational functions with a hole and an LOA, or with odd symmetry. | NEEDS RECORDING |

**Skills**

**U5 L1 Increasing & Decreasing Functions**
- `mcv4u.curve-sketching.inc-dec-from-sign`: read intervals from a factored f′ or from a graph of f′. d1–2

**U5 L2 First Derivative Test for Local Extrema**
- `mcv4u.curve-sketching.fdt-polynomial`: cubics, quartics and quintics with integer critical values. Include a repeated root of f′ (no sign change) and product-form inputs (x − a)²(x − b). **Required:** "signs on the number line, as demonstrated in class". d1–2
- `mcv4u.curve-sketching.fdt-intervals`: open intervals, "x ∈ … ∪ …", split at every critical value, VA and hole. d1–2
- `mcv4u.curve-sketching.fdt-dne-or-hole`: x^{1/3} and x^{2/3} (f′ DNE), and a polynomial with a removable hole. Mark the value on the line and decide. d2–3

**U5 L3 Concavity and Points of Inflection**
- `mcv4u.curve-sketching.poi-polynomial`: f″ = cx(x − d), giving POI coordinates and concavity intervals. d1–2
- `mcv4u.curve-sketching.poi-no-sign-change`: f″ = −kx², so there is no POI. d2
- `mcv4u.curve-sketching.read-second-derivative-graph`: state the rule first, then read the intervals from a graph of f″. d1
- `mcv4u.curve-sketching.poi-reverse`: find constants so that (a, b) is a POI. d3. Seen on Set 3.

**U5 L4 Second Derivative Test for Local Extrema**
- `mcv4u.curve-sketching.sdt-classify`: "∵ f″(c) > 0 ∴ local min". Other methods score 0 when the question names this test. d1–2
- `mcv4u.curve-sketching.sdt-inconclusive`: f″(c) = 0, so write "the second derivative test cannot be used" and fall back to the first derivative test (e.g. x⁴ has a local min). d2–3

**U5 L5 Sketching Polynomial Functions**
- `mcv4u.curve-sketching.poly-intercepts`: the factor theorem, long division and multiplicity. d2
- `mcv4u.curve-sketching.poly-full-sketch`: a cubic or quartic. If the root is messy, the x-intercept is given (≐ value). d3
- `mcv4u.curve-sketching.absolute-extrema-on-r`: even vs odd degree, with a sketch and a one-line reason. d1–2

**U5 L6 Holes and Asymptotes**
- `mcv4u.curve-sketching.asymptotes-holes`: factor, cancel (giving a hole whose y comes from the simplified f), VA, HA by degree, LOA by long division, and a boxed summary with "none". d1–3
- `mcv4u.curve-sketching.asymptote-classifier`: "circle every asymptote type" for three functions. Include the **trap** where the numerator cancels the only denominator factor (answer: no asymptotes). d2
- `mcv4u.curve-sketching.cross-asymptote`: set f equal to the HA or LOA and solve. A solution means it crosses at that point; no solution means it doesn't. d2

**U5 L7 Sketching Rational Functions**
- `mcv4u.curve-sketching.rational-sketch`: linear/linear, 1/(quadratic) and x/((x + a)(x − a)), with f′ and f″ **given**. d2–3

**U5 L8 Sketching More Rational Functions**
- `mcv4u.curve-sketching.rational-hole-loa`: a cubic over a quadratic with a hole and an LOA, with f′ and f″ given. d3
- `mcv4u.curve-sketching.rational-odd`: (ax² + b)/x³-type functions, which cross the HA at their x-intercepts. d3

---

## Unit 5.5: Derivatives of Trigonometric Functions

Drive folder "5.5. Derivatives of Trigonometric Functions". In class these are "Unit 5 Day 8–9". Assessment: "Unit 5 Quiz: Derivatives of Trig Functions", 30 marks, **no calculator**.

| # | Lesson | Day | Goal | Video |
|---|---|---|---|---|
| 1 | Limits of Trig Functions – The Sine Function | 8 | Use the basic trig limits, sinθ/θ → 1 (radians) and (cos x − 1)/x → 0, derive d/dx sin x from first principles, and apply the chain rule to sine. | NEEDS RECORDING (two videos) |
| 2 | Derivative of the Cosine and Tangent Functions | 9 | Derive cos (two ways) and tan (by the quotient rule), then use the chain, product and power rules with trig, special angles and tangent lines. | NEEDS RECORDING (two videos) |

**Skills**

**5.5 L1 Limits of Trig Functions – The Sine Function**
- `mcv4u.trig.basic-limits`: read lim sinθ and lim cosθ from graphs, and fill in a sinθ/θ table in radians. d1
- `mcv4u.trig.special-limit`: sin(ax)/(bx) or (ax)/sin(bx). Multiply by a/a and state "as x → 0, ax → 0". **A bare answer scores 0.** d1–2
- `mcv4u.trig.special-limit-ratio`: sin(ax)/sin(bx). d2. Seen on other tests.
- `mcv4u.trig.conjugate-limit`: (cos x − 1)/x and close variants. d2–3
- `mcv4u.trig.sin-first-principles` [EXT]: d/dx sin x. d3
- `mcv4u.trig.sin-chain`: sin(poly) in the composition and Leibniz layouts. d1–2
- `mcv4u.trig.sin-drill`: k·sin(ax + b), identity first (2 sin x cos x → sin 2x), sinⁿ(poly), sin(eˣ), sin(ln kx), and the product sin x·ln x. d1–3

**5.5 L2 Derivative of the Cosine and Tangent Functions**
- `mcv4u.trig.cos-derivation` [EXT]: by first principles, or by differentiating sin²x + cos²x = 1. d3
- `mcv4u.trig.tan-derivation`: tan x = sin x/cos x, the quotient rule, then the Pythagorean identity. d2
- `mcv4u.trig.cos-tan-chain`: the composition layout (**required** on one quiz item) and the Leibniz layout (**required** on another, up to 3 links). d1–3
- `mcv4u.trig.powers`: sinⁿ, cosⁿ and tanⁿ of a polynomial, applying power, then trig, then inner. d2–3
- `mcv4u.trig.trig-of-trig`: sin(tan x), cos(sin x) and sin(e^{cos x}). d2–3
- `mcv4u.trig.product-quotient`: trig with logs or exponentials, simplified with the Pythagorean identity. d2–3
- `mcv4u.trig.negative-or-root-powers`: [sin(…)]⁻¹ and √(sin 2x + cos 2x). d3
- `mcv4u.trig.derivative-at-special-angle`: exact values at 0, π/6, π/4, π/3, π/2, π and 2π. d2
- `mcv4u.trig.tangent-special-angle`: standard form with exact √ and π. Worth about 6 marks on the quiz. d3
- `mcv4u.trig.reciprocal-functions` (optional): sec, csc and cot via the quotient rule, citing the Pythagorean identity. d2–3. Seen on Set 3, not in the notes.

---

## Units 6–9 (coming later: titles only)

The titles come from the regular-course vectors tests found in the "Extra Calc Tests" folder.

- **Unit 6:** Geometric Vectors
- **Unit 7:** Algebraic Vectors
- **Unit 8:** Lines (test title "Lines in a Plane")
- **Unit 9:** Equations of Planes

---

## Optional refreshers (not in the Drive; outside the lesson numbering)

These are planned in the current `course.ts` but have no Drive lesson. Keep them only as short prerequisite pages that feedback can link to:
- **Rationalizing with the Conjugate**: the recorded first-principles video relies on it.
- **Limits in Indeterminate Form (0/0)**
- **Continuity**

The idea of "slope of a tangent / instantaneous rate of change" is folded into U1 L1, because it was part of the unscanned Day 1.
