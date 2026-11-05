# Tangent: Methods & Notation House Style (MCV4U Units 1–5.5)

This document sets how every worked solution, hint, video board and answer key on the site is written. It comes from the class notes and from the marked tests in the Drive (see the reader reports in this folder). Wherever a unit test says "as demonstrated in class", that layout is listed here as **REQUIRED**, because tests deduct marks for skipping it.

**Precedence.** Our three recorded videos (first principles, power rule, quotient rule) are authoritative *for their own lessons*. Where the class notes do something different, §9 lists the difference and how the site resolves it. Everywhere else, follow this document.

**Do not copy the sources' answers.** The notes are a student's filled-in handouts, and the tests are students' marked papers. Together they contain dozens of slips, and teachers accepted several wrong final answers. Generate answer keys by computation, never from the scans. §10 lists the known slips.

---

## 1. Notation conventions

| Thing | House style | Notes |
|---|---|---|
| Derivative | f′(x), y′, g′(x), h′(t); dy/dx and d[f(x)]/dx | Both appear from Unit 1. dy/dx is "not a fraction", read "dee y by dee x". |
| Higher derivatives | f″(x), y″, d²y/dx²; y‴ or **y⁽³⁾** (the brackets are compulsory), d³y/dx³ | y⁽³⁾ is a derivative. y³ is a power. |
| Limit definition | f′(x) = lim_{h→0} [f(x+h) − f(x)] / h | Always the **h-form**. Never Δx, never x → a. Keep "lim_{h→0}" on every line until the limit is taken. |
| Composition | (f∘g)(x) = f(g(x)), also written f[g(x)] | Read "f of g at x". The outer function is f and the inner is g. |
| Chain rule (prime) | h′(x) = f′[g(x)]·g′(x) | |
| Chain rule (Leibniz) | d[(inner)ⁿ]/dx = d[(inner)ⁿ]/d(inner) · d(inner)/dx | **Write the inner expression in full in the denominator. Never replace it with u on tests.** |
| Implicit | d(y²)/dy · dy/dx | Never jump straight to 2y·y′. |
| Logs | ln x, log_b x, and log x for base 10 | |
| Trig powers | sin²x means (sin x)². Rewrite sinⁿ(…) as [sin(…)]ⁿ before differentiating. | Radians always. |
| Domain | {x \| x ≥ 3, x ∈ ℝ} (set-builder) | Use > when the root is in a denominator. |
| Intervals | x ∈ (a, b) ∪ (c, +∞) | Open intervals for increase, decrease and concavity. Write "+∞" with the plus sign. |
| Approximate | ≐ | Unit 5 rounds y-values to 2 decimals. Unit 4 rounds to 1 decimal when the question says so. |
| Therefore / because | ∴ / ∵ | Every solution ends with a ∴ line. |
| Rejected roots | "(−9 is inadmissible)" | Use for negative lengths, times before t = 0, values outside the interval, and values outside the domain. |
| Signs on sign lines | "+ve" / "−ve" | Add ↗/↘ for f′ and up/down (or ∪/∩) for f″. |

**Helper letters.** When a rule needs helper functions, pick letters that **don't clash with the question's own function name**:
- If the question gives h(x), use f and g.
- If it gives f(x), use g and h (or h and g).
- If it gives g(x), use f and h.

Proofs are the exception: **use exactly the letters the question gives**. Tests say "you may not replace them".

**Never write the informal mnemonic as working.** (fg)′ = f′g + fg′ is "informal, don't write on test". Write the full form f′(x)g(x) + f(x)g′(x), with each factor in brackets.

---

## 2. How answers are written (all units)

1. **Exact values** unless the question asks for rounding: fractions, surds, π, e and ln b. No-calculator units (1, 2, 3, 5.5) are always exact.
2. **Positive exponents** in final answers, rewritten back to radicals where natural. For example, 2x^{−3/4} → 2/∜(x³). Tests often print this instruction. The power-rule lesson treats it as optional; see §9.
3. **Factored form** when the question asks for it, or when the notes' "simplify" means it:
   - pull out the numeric GCF and each repeated base at its **lowest** power (including negative powers);
   - simplify the bracket;
   - factor the remaining quadratic if possible.
   - Leave quotient-rule denominators as [g(x)]², unexpanded.
4. **Single fraction** when asked: combine over a common denominator and clear compound fractions.
5. **"Natural logarithms only"**: convert log_b with log_b M = ln M / ln b.
6. **Tangent lines in standard form Ax + By + C = 0**:
   - A > 0, integer coefficients, and no common factor.
   - Exact constants such as π, √3, e and ln 2 may appear inside coefficients, e.g. 8x − y ln 2 − 8 = 0 or 6x − 3y − π + 3√3 = 0.
   - Clear every fraction.
7. **Points** are ordered pairs (x, y). Never write "x ∈ (0, 8)" to mean intercepts.
8. **Concluding statement**: every solution ends with "∴ …".
   - For applied questions, the ∴ sentence answers the question asked, in words, with units.
   - Rates use squared and cubed units correctly (cm²/s, m³/min).
   - Related rates and decreasing quantities: the working keeps the sign (dV/dt = −8). The conclusion states the magnitude with **"increasing"/"decreasing"**, e.g. "∴ the radius is decreasing at 1/(72π) cm/s".
   - Optimization: answer exactly what was asked (dimensions, or "distance from the cottage"), not just x.
9. **"None" explicitly.** If there are no local extrema, POIs, asymptotes, holes or increasing intervals, write "none". Tests require it.
10. **Rounding instruction.** If the question says "to one decimal place" or "exact", obey it. The marked tests deducted for unreduced fractions such as 50/6.

---

## 3. Unit 1 templates (Derivatives)

### 3.1 First principles (U1 L1)
**REQUIRED:** write the definition first. The test awards marks for "include the formula used".

**Polynomial** (our video's method):
1. f′(x) = lim_{h→0} [f(x+h) − f(x)]/h
2. Find f(x+h) on its own line: replace every x with (x+h) in brackets, then expand.
3. Substitute f(x+h) and f(x) into the formula, distribute the negative over f(x), and cancel like terms.
4. Every remaining term has an h. **Divide one h out of each term**, then write lim_{h→0}(…).
5. Let h → 0. ∴ f′(x) = …

**Square root** (our video's method): after step 3, multiply by the conjugate over itself. The top becomes (first)² − (second)². Keep the bottom as h(…) unexpanded, cancel h, substitute h = 0, and combine √A + √A = 2√A.

**Rational function** (class test method, not in our video):
1. f′(x) = lim_{h→0} [f(x+h) − f(x)]/h
2. Write it as lim [1/(x+h−a) − 1/(x−a)]·(1/h). Use **multiply by 1/h**, not a stacked fraction.
3. Take a common denominator (x+h−a)(x−a). The numerator collapses to −h.
4. Cancel h, then let h → 0, giving −1/(x−a)². ∴ f′(x) = …

**At a point:** f′(a) = lim_{h→0}[f(a+h) − f(a)]/h uses the same steps with (a+h) in brackets. To recognise a given limit as f′(a), identify f(a) inside it.

### 3.2 Differentiability (U1 L2)
Explain in two sentences:
- *Differentiable point:* "the graph is a straight/smooth piece, so a single (unique) tangent exists ∴ differentiable at x = a."
- *Corner:* "there is a **cusp** (corner): the slope from the left is m₁ and from the right is m₂, so a unique tangent does not exist ∴ not differentiable at x = a."
  - The class says "cusp" for the vertex of a V, while textbooks say "corner". Our solutions say "cusp (corner)". Accept either.
- *Discontinuity:* "there is a discontinuity (jump/hole) at x = a ∴ not differentiable at x = a."
- A cusp is **continuous**. It is never a reason for a *discontinuity*.

### 3.3 Limit laws (U1 L3)
- Apply **one law per line**. In practice mode, show the law to the right after a brace, e.g. "} lim[f·g] = lim f · lim g". Tests don't require the law's name, but each law must visibly appear.
- Order of laws: product or quotient → sum/difference → constant multiple → power/root → substitute (Laws 1 and 2, lim c = c and lim x = a).
- **Quotient law: check the denominator first.** If its limit is 0 and the numerator's is not, then Law 6 can't be used. Give the one-sided behaviour (LHL → −∞, RHL → +∞, from a sketch or a sign check) and conclude "∴ the limit does not exist". Follow the second U1 copy here, not the main copy, which wrongly applied Law 6 to "29/0".

### 3.4 Basic rules (U1 L4)
1. **Rewrite** every radical or reciprocal as a power: 8∜x = 8x^{1/4}, and 4/x³ = 4x^{−3}, with the number staying on top.
2. Apply the power rule term by term. Show the coefficient times the bracketed result, e.g. 5(2x), and write "+ 0" for constants.
3. Simplify, and give **positive exponents** (see §9 for the power-rule lesson).

Also:
- **Simplify first** when a power of a power or a product of powers appears: (3x⁵)⁴ = 81x²⁰.
- **Expand first** for (ax + b)² before the chain rule is taught.
- **Constants that look like functions** (k√19, π², 2/3, ln 5, e⁴) go to 0. Write "constant".
- Other variable names keep their own primes: h(t) → h′(t).

**Proofs [EXT]:**
- Constant multiple: lim [k·g(x+h) − k·g(x)]/h = lim k[g(x+h) − g(x)]/h = k·lim[…]/h (Law 3) = k·g′(x).
- Sum: regroup as [p(x+h) − p(x)]/h + [q(x+h) − q(x)]/h, split (Law 4), giving p′ + q′.

### 3.5 Tangent lines (U1 L5, and every later unit)
1. m = f′(x). Differentiate first.
2. Slope at the point: f′(a). The derivative may be substituted **before** expanding.
3. y-value: f(a), giving the point (a, f(a)).
4. Use the **slope formula** m = (y − y₁)/(x − x₁). Cross-multiply, clear fractions and move everything to one side.
5. ∴ The equation of the tangent at x = a is Ax + By + C = 0.

The class never uses y = mx + b or the point-slope form written as y − y₁ = m(x − x₁). The resulting line is the same, so accept any correct equivalent line in practice. When the question says standard form, standard form is required.

**Given slope / horizontal tangents:**
- Set f′(x) = m (or 0), move to one side, factor (GCF, then trinomial or decomposition) or use the quadratic formula.
- A negative discriminant means "no real solution ∴ no such points".
- Find the y-values with exact fractions and a common denominator.
- For quotients, set only the **numerator** = 0. Factor out any common factor first, e.g. (2x + 4)[…].

### 3.6 Product rule (U1 L6)
- Rule as written: if p(x) = f(x)·g(x), then p′(x) = f′(x)·g(x) + f(x)·g′(x).
- Optional side-work box: list f, f′, g, g′, then write the main line with every factor in brackets.
- Expand, collect, and give positive exponents. With "do NOT rewrite before differentiating", apply the rule to the given factors (negative exponents included), not to an expanded form.
- **Extended:** (fgh)′ = f′gh + fg′h + fgh′, derived by grouping (gh). To evaluate f′(a), substitute before expanding.
- **Abstract:** xⁿ·g(x) → nxⁿ⁻¹g(x) + xⁿg′(x). Factor it as xⁿ⁻¹[n·g(x) + x·g′(x)].
- **Proof [EXT]:**
  1. Write p′(x) = lim[f(x+h)g(x+h) − f(x)g(x)]/h.
  2. **Add zero:** subtract and add f(x)·g(x+h).
  3. Split into two fractions and factor each.
  4. Apply Law 4 (sum), then Law 5 (product).
  5. lim g(x+h) = g(x) (continuity), giving f′(x)g(x) + f(x)g′(x). End with Q.E.D. or ∴.
- **Reasoning with continuity only** (f = x·g(x), with g only continuous): use first principles, not the product rule. For example, f′(0) = lim[h·g(h) − 0]/h = lim g(h) = g(0). The product-rule shortcut assumes g′ exists, which isn't given.

### 3.7 Quotient rule (U1 L7)
**Our video's steps are authoritative:**
1. f = top, g = bottom.
2. Find f′(x) and g′(x) **first**.
3. Write h′(x) = [f′(x)g(x) − f(x)g′(x)] / [g(x)]², with each product in brackets.
4. Expand the top, keeping the subtracted product in brackets.
5. Distribute the negative.
6. Collect like terms. The bottom stays as [g(x)]².
7. Factor a common factor out of the top if you want or if asked, and factor the denominator if possible (e.g. a sum of cubes).

**Proof via the product rule [EXT]** (class method; 5 marks on the test, with the question's letters). If a(x) = b(x)/c(x):
1. a(x)·c(x) = b(x)
2. Differentiate both sides with the product rule: a′c + ac′ = b′
3. Isolate: a′ = (b′ − ac′)/c
4. Substitute a = b/c: a′ = [b′ − (b/c)c′]/c
5. Common denominator: a′ = (b′c − bc′)/c²
6. ∴ proven

Do not prove it from first principles or via b·c⁻¹ on this course.

### 3.8 Composite functions (U1 L8)
State "let f(x) = (outer), g(x) = (inner)", then verify by writing f(g(x)) = f(inner) = original. Choose f and g so each is easy to differentiate.

### 3.9 Chain rule: four layouts (U1 L9–L12, and Units 2–5.5)
The test names the layout. If it doesn't, any correct layout earns the marks.

**(A) "Composite functions / composition of functions" layout. REQUIRED when named.** Write every line:
```
let f(x) = <outer>        f′(x) = …
let g(x) = <inner>        g′(x) = …
f′[g(x)] = …              ← its own line (marks were lost for skipping this, and for skipping the g/h lines)
h(x) = f[g(x)]  ⇒  h′(x) = f′[g(x)]·g′(x)
      = (…)(…)            ← substitute
      = simplified / factored
∴ h′(x) = …
```
From Unit 3 onward, the "let" lines may be written with arrows: let g(x) = 5x³ + 7x → g′(x) = 15x² + 7.

**(B) Leibniz layout. REQUIRED when named, and "the expected and proper notation for tests and the exam".**
```
dy/dx = d[(3x²−2x)⁷]/d(3x²−2x) · d(3x²−2x)/dx
      = 7(3x²−2x)⁶ · (6x−2)          ← substitution line shows ALL factors (½ mark lost for omitting one)
      = 14(3x²−2x)⁶(3x−1)            ← factor the numeric GCF out of the inner derivative
```
- Three or more links get one fraction each, e.g. d[log₇(4x+1)³]/d(4x+1)³ · d(4x+1)³/d(4x+1) · d(4x+1)/dx.
- The u-substitution version (let u = …, dy/du·du/dx) is shown once for understanding and never used on tests.

**(C) Power-chain shortcut**: y = [f(x)]ⁿ gives y′ = n[f(x)]ⁿ⁻¹·f′(x), in one line. Three instruction modes:
- "Do not show Leibniz": one line.
- "Show the Leibniz step": write the (B) line first.
- "Do not simplify": stop after applying the rule.

**(D) "Stuff" summaries** (Units 3 and 5.5): d(e^stuff) = stuff′·e^stuff, d(ln stuff) = stuff′/stuff, and so on. Use these for quick one-line items.

**Combining rules (U1 L12):**
1. Apply the outer rule (product or quotient), then the chain rule inside each factor.
2. Factor out the GCF: the numeric GCF and each repeated base at its **lowest** power. With negative exponents, the lowest power is the most negative, e.g. (x + 2)⁻⁶.
3. Expand and collect what's left in the square bracket, and factor it if possible.
4. Show "alternatively" routes where helpful: the quotient rule, a product with a negative exponent, or chain-of-a-quotient. All give the same factored answer.
5. "Show the Leibniz notation after differentiating" means a separate line (ii) restating the step in (B) form.

**Abstract nested chains:** use one Leibniz factor per layer, then rewrite in prime notation, with the constants collected in front. For example, y = f([h(2x + 3)]⁵) gives y′ = 10[h(2x+3)]⁴·h′(2x+3)·f′([h(2x+3)]⁵).

---

## 4. Unit 2 templates (Derivative Applications)

### 4.1 Higher derivatives
- Differentiate once and write the result on its own line, simplified, before differentiating again.
- Rewrite radicals as rational exponents.
- **Combine like terms** before the next derivative; the test deducted for not doing so.
- A constant over a power, such as 3/(2x²), may be rewritten as (3/2)x⁻² for the power rule. That is quicker than a second quotient rule.

### 4.2 Motion
- v(t) = s′(t) and a(t) = v′(t) = s″(t). Units: m, m/s, m/s².
- **Maximum height:** set v(t) = 0, solve, then evaluate s.
- **Velocity at a given height:** set s(t) = height, factor, reject t = 0 or negative t as **inadmissible**, then evaluate v. Keep the sign in the answer ("velocity is −30 m/s").
- **When is v > 0 on a domain:**
  1. Factor v(t) and find its zeros.
  2. Reject zeros outside the domain.
  3. **Show a sign chart or test values.** Marks were lost for "show how you know".
  4. Give the interval within the domain, e.g. 1 < t ≤ 10.
- Other tests also use: at rest (v = 0); direction (sign of v); speeding up or slowing down (same or opposite signs of v and a); total distance = Σ|s(tᵢ₊₁) − s(tᵢ)|, split at the rest times.

### 4.3 Implicit differentiation [EXT]. REQUIRED layout ("Leibniz notation as demonstrated in class")
1. Write d/dx of **every term** separately, on both sides: d(x²)/dx + d(4y²)/dx = d(25)/dx.
2. For any y-term, show the chain step explicitly: **d(4y²)/dy · dy/dx**.
3. Write products of x and y with the product rule in Leibniz pieces, e.g. d(5x³)/dx·y² + 5x³·d(y²)/dy·dy/dx.
4. Evaluate the derivatives. The derivative of a constant is 0.
5. Move every dy/dx term to the left and everything else to the right.
6. **Factor out dy/dx** and divide.
7. If a point is given, substitute it **after** solving for dy/dx. For a tangent line, follow §3.5.

**Second derivative** (on the test, not in the notes):
1. Write dy/dx = −x·y⁻¹.
2. Use the product rule with d(y⁻¹)/dy·dy/dx. The quotient rule on −x/y is also accepted.
3. Substitute dy/dx.
4. Simplify over y³.
5. **Substitute the original equation**, e.g. x² + y² = 25 gives −25/y³. The answer must be in x and y only.

### 4.4 Related rates [EXT]. REQUIRED communication template
The test prints this as its marking checklist. Lay out every solution as:
```
(Let statements + labelled diagram — when the question asks; always for two-object problems)
Determine: dh/dt at the instant when h = 20 cm          (units)
Given:     dV/dt = 180 cm³/s                            (units; signed)
Constants: r = 2 cm   (when something is fixed)
Primary equation:  V = (1/3)πr²h   → (similar triangles: r = h/2) → V = (π/12)h³
Differentiate w.r.t. t (Leibniz):  dV/dt = d[(π/12)h³]/dh · dh/dt = (π/4)h² · dh/dt
Side calculations (right-hand column, arrow to where used):  "Need r when A = 81π": r = ±9, −9 inadmissible
Substitute (ONLY now):  180 = (π/4)(400)·dh/dt
Solve:  dh/dt = 9/(5π)
∴ The water level is rising (increasing) at 9/(5π) cm/s.
```
Rules:
- **"NEVER substitute a value for a changing dimension until AFTER you have taken the derivative."** Known constants may be substituted at any time. Two routes are both valid for a constant-radius cylinder: substitute r first, or use the product rule with dr/dt = 0.
- **Sign conventions (Cartesian):**
  - Right and up are +; left and down are −.
  - Rates moving left or down (west, south) are negative, and so are draining, deflating or shrinking quantities.
  - Use **signed positions** for moving objects, x = x₀ + (dx/dt)·t, so an object can cross the origin.
- **Instant values from time:** r = r₀ + (dr/dt)·t, or V = V₀ + (dV/dt)·t. State any assumption ("starting from r = 0").
- **Similar triangles:** give a formal AA~ statement for cones. Express r in terms of h, substitute *before* differentiating, and keep the variable you need. The notes' margin rule: "don't sub, must derive (not a constant)".
- **Two or more changing dimensions:** use the product or extended product rule (e.g. dV/dt = wh·dl/dt + lh·dw/dt + lw·dh/dt). Constant volume means dV/dt = 0.
- **Formula bank** (students memorise it; there is no formula sheet):
  - circle C = 2πr, A = πr²
  - sphere V = (4/3)πr³, SA = 4πr²
  - cone V = (1/3)πr²h
  - cylinder V = πr²h, SA = 2πr² + 2πrh
  - square A = s²
  - rectangle A = lw
  - prism V = lwh
  - Pythagoras x² + y² = c²
- **The 6-step strategy** (U2 L8):
  1. Primary equation.
  2. What to find.
  3. What is given (units are clues).
  4. What is constant and what is changing.
  5. With more than one variable, relate them (similar triangles).
  6. Differentiate before substituting.
- Exact answers only, since there is no calculator. Do not rationalise unless asked.

---

## 5. Unit 3 templates (Exponential & Logarithmic)

**Rules:**
- d(eˣ)/dx = eˣ. This is "not required to prove"; it is accepted from the slope table.
- d(e^{g(x)})/dx = g′(x)·e^{g(x)}
- d(bˣ)/dx = bˣ ln b, and d(b^{g(x)})/dx = b^{g(x)}·ln b·g′(x)
- d(ln x)/dx = 1/x, and d(ln g(x))/dx = g′(x)/g(x)
- d(log_b x)/dx = 1/(x ln b), and d(log_b g(x))/dx = g′(x)/(g(x)·ln b)
- **ln e = 1 and ln 1 = 0. ln e, ln 5 and e⁴ are constants, so their derivatives are 0.**

**Derivations, written as in class [EXT]:**
- *ln x* (flagged "may be on the test"):
  1. y = ln x ⇒ e^y = x
  2. d(e^y)/dy·dy/dx = d(x)/dx
  3. e^y·dy/dx = 1
  4. dy/dx = 1/e^y = 1/x
- *bˣ* ("fair for test"):
  1. y = bˣ
  2. ln y = x ln b (ln b is a constant)
  3. d(ln y)/dy·dy/dx = ln b
  4. (1/y)dy/dx = ln b
  5. dy/dx = bˣ ln b

  Do not use the e^{x ln b} route.
- *log_b x*, three ways: change of base then constant multiple; change of base then quotient rule; or b^y = x then implicit differentiation.

**Methods:**
- Every chain item can be shown in **layout (A)** or **(B)** from §3.9. Q-level instructions name one of them.
- **Use log laws before differentiating** when the function is ln or log_b of a product, quotient, power or root:
  1. Expand.
  2. Differentiate term by term.
  3. Combine into a single fraction.
  4. Factor.

  Optionally show the "without log laws" route (quotient rule for the inside, times its reciprocal) to show why the laws help. Simplify roots inside logs first: log₂√(x² + 4) = ½log₂(x² + 4).
- **Final-answer form:** write the constant factor first, e.g. 2(ln 8)(8^{2x−3}) or (4 ln 9)(9^{4x+3}). Factor out the common exponential (e^{4x}, 5ˣ). With "natural logs only", convert log_b and give a single fraction.
- **Product rule with exponentials** (e.g. a second derivative of e^{kx}(linear)):
  1. Optionally label f, f′, g, g′ above the terms.
  2. Expand and collect.
  3. Factor out e^{kx}.
  4. Repeat for the next derivative.
- **Implicit with exponentials and logs** follows §4.3:
  - d[e^{xy}]/d(xy)·d(xy)/dx, with the product rule for xy written out.
  - For log_b(xy), either chain through xy or apply the product law first. Both give the same answer.
- **Exact evaluation:** use log₂8 = 3, ln e² = 2 and similar. Give a single fraction such as (18 ln 2 + 2)/ln 2.
- **Solving ln x = c:** x = e^c. Reject x ≤ 0 as outside the domain.
- **Logarithmic differentiation of xˣ** is never taught or tested in this class, so don't use it in model solutions. It appears only on another school's test.

---

## 6. Unit 4 templates (Optimization)

### 6.1 Absolute extrema on [a, b]
1. f′(x).
2. Set 0 = f′(x), factor, and write "∴ critical values are …". Mark roots outside [a, b] **"inadmissible"**.
3. Evaluate the **original f** at each endpoint and each admissible critical value, in x order. Use exact fractions at fractional endpoints.
4. ∴ The absolute maximum is __ at x = __, and the absolute minimum is __ at x = __. If two values tie, give both x-values.

The class **never** uses the first- or second-derivative test in this unit. It compares function values only.

### 6.2 The 8-step optimization template (full solution). REQUIRED (the test prints it as a checklist)
1. **Diagram**, clearly labelled with the variables and the known information.
2. **Let statements**, one per line, with units: "let w be the width of the field (m)".
3. **Constraint (secondary) equation**, solved for the *other* variable, e.g. l = 800 − 2w.
4. **Primary equation** in function notation, in **one variable**, expanded: A(w) = 800w − 2w².
5. **Restrictions**:
   - Every dimension > 0.
   - Solve each inequality ("negatives flip the inequality").
   - Combine into an interval, w ∈ (0, 400).
   - "At least" constraints (h ≥ 4, physical endpoints) give a **closed** interval.
6. **Differentiate**, set 0 = A′(w), and solve. Mark roots outside the interval or negative roots "inadmissible". Use the quadratic formula with exact simplified radicals (√300 = 10√3).
7. **Test critical values and endpoints in the primary function.** Evaluate at the interval's endpoints *even when the interval is open*, e.g. A(0) = 0 and A(400) = 0. This is house style, so keep it.
   - **Open-ended domain (0, ∞):** the endpoints are undefined, so **select test values** to stand in for them: "P(0) undefined → check P(1)" and "P(+∞) undefined → check P(100)". One value on each side of the critical value is also accepted.
8. **Back-substitute** for the other dimension. Then write "∴ The maximum/minimum is __ when __", with units, answering **what was asked**. For example, write "land 15 km from Kevin", not just x = 10.

Other rules:
- Exact or 1 d.p., as the question says. Reduce fractions.
- Keep a constant factor outside throughout, e.g. A = (12/7)(50w − 9w²).
- When the derivative has a constant denominator, pull the constant out rather than using the quotient rule.
- **Exponential models:** factor out e^{…} and write "e^{…} = 0 has no solution". If there are no critical values at all, the extrema are at the endpoints.
- **Radical (Pythagorean) models:**
  1. y = √(x² + d²), with the negative root inadmissible.
  2. Rewrite as (…)^{1/2} and differentiate with the chain rule.
  3. Isolate the radical and **square both sides**.
  4. Take ± and reject the negative root.
- **Units check:** time = distance ÷ speed (divide by speed, never multiply).
- **Set-up-only questions** (test Q6–8): let statements, diagram, restrictions, and the objective function in **one variable, expanded and simplified**. Then **STOP**: do not differentiate or solve.

### 6.3 Rate of change in context
Differentiate, evaluate, round as told, and write an interpretation sentence **with units**. For example: "2 hours after it starts, the percent of students passing the rumour on is increasing at about 3.1% per hour."

---

## 7. Unit 5 templates (Curve Sketching)

### 7.1 Critical numbers (class definition)
A critical number occurs where:
- f′(x) = 0 (a horizontal tangent);
- f′(x) does not exist (a cusp or vertical tangent);
- or x is excluded from the domain of f (an asymptote or hole).

The third case differs from most textbooks. Always mark VA and hole x-values on the sign line, labelled "VA" or "undef", **and never call them extrema**.

### 7.2 Sign-chart conventions. REQUIRED ("indicate signs on the number line, as demonstrated in class")
- A horizontal line with a tick at **every** critical value, VA and hole.
- **Below each region:** the sign, "+ve" or "−ve". Optionally write the sign of each factor first, e.g. (−)(+)(+), then the overall sign.
- **Above each region:** ↗ or ↘ for f′, and "up"/"down" (∪/∩) for f″.
- **Under each tick:** "local max", "local min", "VA", "undef", "POI" or "hole".
- Test values: one in each region, written as f′(test) = value or just its sign.
- Then **coordinates** of each extremum or POI, and **intervals**.

### 7.3 First derivative test
1. f(x) with its domain tag ("; x ∈ ℝ" or "; x ≠ 2").
2. f′(x), expanded or factored.
3. "let f′(x) = 0", factor, and solve each factor.
4. The sign line.
5. "For x = c, f′ changes from +ve to −ve ∴ f has a local maximum at x = c". If there is no sign change, there is no extremum.
6. f(c), to 2 dp (≐) or exact.
7. ∴ Local max (…), local min (…) (or "none"). Then increasing: x ∈ … and decreasing: x ∈ ….

**Intervals.** Write open intervals, **split at every critical value, VA and hole, even where the sign doesn't change**, e.g. decreasing x ∈ (−∞, 0) ∪ (0, 3/4). The answer checker should:
- accept the merged form only where the merge point is inside the domain;
- never accept merging across a VA or hole;
- never accept a reversed interval.

### 7.4 Concavity and POIs
1. f″(x), with a note of where it is undefined.
2. "let f″(x) = 0" and solve.
3. The sign line with up/down.
4. A POI exists only where f″ **changes sign** *and* f(c) exists. A concavity change across a VA is **not** a POI: "x = 2 is an asymptote ∴ no POIs".
5. Give the POI coordinates, then concave up: x ∈ … and concave down: x ∈ ….

Before reading a graph of f″ (or f′), **state the rule first**: f″ > 0 ⇒ concave up.

### 7.5 Second derivative test
1. Find the critical values from f′ = 0.
2. Evaluate f″(c) for each one: "∵ f″(c) > 0 ∴ local min (concave up)" or "∵ f″(c) < 0 ∴ local max".
3. **If f″(c) = 0 (or DNE), write "the second derivative test cannot be used (inconclusive)"**, then fall back to the first derivative test for that value.
   - x⁴ *has* a local minimum at 0. The notes' "no local extrema" is wrong.
   - When the question demands the second derivative test, any other method scores 0. Still state "inconclusive" for that value.

### 7.6 Polynomial sketch checklist
1. **x-intercepts:** let f(x) = 0 and factor (common factor, or the factor theorem with a test value such as f(−1) = 0, then **long division**). State multiplicities ("double root", "triple root"). If a root is messy, the test gives it (≐ value).
2. **y-intercept:** f(0).
3. **f′:** sign line, local max/min coordinates, increasing/decreasing intervals.
4. **f″:** sign line, POI coordinates, concavity intervals.
5. **Sketch on the grid:**
   - end-behaviour arrows;
   - every key point labelled with its coordinates and role ("local max (3, 57)", "POI (3/2, 30)", "x-int (4.54, 0)");
   - concavity labels;
   - the function's equation.

### 7.7 Holes and asymptotes (rational y = f(x)/g(x)); no limits used
- **Factor both** numerator and denominator.
  - A factor that cancels **completely** gives a **hole**. Its y-value comes from substituting into the *simplified* function.
  - The remaining denominator zeros give the **VAs**.
- **HA by degree:**
  - degree of top < degree of bottom ⇒ y = 0;
  - equal degrees ⇒ the ratio of leading coefficients;
  - degree of top = degree of bottom + 1 ⇒ no HA, but a **LOA**, which is the **quotient of the long division** (drop the remainder);
  - degree of top ≥ degree of bottom + 2 ⇒ neither.
  - Say "LOA" (linear oblique asymptote), not "slant asymptote".
- **Boxed summary:** "VA: x = 4; HA: none; LOA: y = 2x + 9; Hole: (1, 4)". Write "none" for each feature that doesn't exist.
- **Factor before classifying.** The trap: a numerator that cancels the only denominator factor gives a line with a hole, so the answer is "no asymptotes".
- **Crossing check:** set f(x) equal to the HA or LOA, cross-multiply and solve. A solution means "crosses at (…)". A contradiction such as "−2 = 12" means "no solution ∴ does not cross".

### 7.8 Rational sketch checklist (f′ and f″ are GIVEN in class)
1. f(x) and its domain.
2. Factor and simplify, giving the hole(s).
3. VA, HA and LOA, with "none" where needed.
4. Intercepts: for the x-intercept let y = 0; for the y-intercept let x = 0. Write "none" if there are none.
5. Does f cross the HA or LOA?
6. f′ = 0, a sign line including the VAs and holes, extrema and intervals.
7. f″ = 0, a sign line including the VAs, POIs and concavity.
8. Sketch:
   - dashed asymptotes labelled with their equations;
   - open circles at holes;
   - every point labelled.

---

## 8. Unit 5.5 templates (Trig Derivatives)

**Limits:**
- lim_{θ→0} sinθ = 0 and lim_{θ→0} cosθ = 1, read from the graphs.
- lim_{θ→0} sinθ/θ = 1 by a **calculator table in radians**. There is no squeeze proof; warn "radians!".
- lim cosθ/θ does not exist, so it is "not very helpful".
- **lim (cos x − 1)/x = 0:**
  1. Multiply by (cos x + 1)/(cos x + 1).
  2. Use 1 − cos²x = sin²x.
  3. Split into lim(−1)·lim(sin x/x)·lim(sin x)·lim 1/(cos x + 1) = (−1)(1)(0)(½) = 0.
- **Special-limit items: a bare answer scores 0.** For sin(4x)/(3x):
  1. Multiply by 4/4 to get [sin(4x)/(4x)]·(4/3).
  2. State "as x → 0, 4x → 0".
  3. Write the product of limits, 1·(4/3).
  4. ∴ 4/3, boxed.

**Derivations:**
- *sin x, first principles:*
  1. Write the definition.
  2. Use the compound angle formula sin(x + h) = sin x cos h + cos x sin h.
  3. Group: sin x(cos h − 1) + cos x sin h.
  4. Split the limits and pull out the x-terms as constants.
  5. sin x·0 + cos x·1 = cos x.
- *cos x:* by first principles in the same way (giving −sin x), **or** "Or" method 2: differentiate sin²x + cos²x = 1 with Leibniz links, d[sin²x]/d(sin x)·d(sin x)/dx + d[cos²x]/d(cos x)·d(cos x)/dx = 0, then solve for d(cos x)/dx. Note that this assumes cos x ≠ 0.
- *tan x:*
  1. Write tan x = sin x/cos x.
  2. Apply the quotient rule: [cos x·cos x − sin x(−sin x)]/cos²x.
  3. The Pythagorean identity gives 1/cos²x = sec²x.

**"Stuff" summary:**
- d sin(stuff) = cos(stuff)·stuff′
- d cos(stuff) = −sin(stuff)·stuff′
- d tan(stuff) = sec²(stuff)·stuff′

**Methods:**
- Every chain example is shown in **both** layout (A) and layout (B). The quiz requires (A) on one item and (B), up to 3 links, on another.
- **Powers of trig:** rewrite as [trig(…)]ⁿ, then apply power, then trig, then inner, each as its own factor. Multiply the constants and move the x-factor to the front: 48x cos³(2x² − 7) sin(2x² − 7).
- **Identities before differentiating:** 2 sin x cos x = sin 2x. Optionally show the product-rule route ending in cos²x − sin²x = cos 2x.
- **Quotient results:** simplify with the Pythagorean identity, e.g. (cos x + 1)/(1 + cos x)² = 1/(1 + cos x). For a proof (cot, sec), **factor and cite the identity explicitly**; a "missing step" was deducted on another test.
- **Exact values at special angles** (no calculator): use the special triangles (1, 1, √2 and 1, √3, 2) or the sin and cos graphs. Differentiate fully *before* substituting.
- Factoring final answers is "not necessary" on the trig quiz. Accept correct unfactored products.

---

## 9. Where the class notes DIFFER from our three existing videos

The videos stay authoritative for their own lessons. The resolution column says how the site handles each difference.

| # | Video / lesson | Our video does | Class notes or tests do | Resolution on the site |
|---|---|---|---|---|
| 1 | First principles | Polynomial (3x² − 5x) and square root (√(2x − 1), conjugate) | The test's first-principles question is a **rational function** 1/(x − a), done with "·(1/h)" and a common denominator | Not a conflict but a gap. Record the **add-on** (RECORDING_PLAN V02) in the same step style (f(x+h) on its own line, lim on every line). Add the `rational-derivative` skill. |
| 2 | First principles | "Divide one h out of every term" | Factor the h out and cancel; for rationals, the numerator collapses to −h, which is then cancelled | Equivalent. Keep the video's wording for polynomial items and accept both. For rational items, cancel the h factor. |
| 3 | First principles | Ends on the simplified limit | Every solution ends "∴ f′(x) = …"; the test also gives a mark for writing the definition first (the video does write the formula first) | Site model solutions add a final ∴ line. This doesn't contradict the video. |
| 4 | First principles | No domain | The test has a 2-mark domain item (set-builder, ≥ vs >) | Gap. Add the `domain` skill and cover it in add-on V02. |
| 5 | Power rule | "Negative exponents are a full answer; rewrite back if you want" | "Write final answers with **positive exponents**" is printed on the notes' exercise and on test items | In the power-rule lesson, keep accepting both, as the video says. In unit tests, and in any item that prints the instruction, require positive exponents. Add one line to the lesson notes: "Tests usually ask for positive exponents." |
| 6 | Power rule (lesson notes and the `tangent-slope` skill) | Tangent line via **y = mx + b**, solving for b. This is site text marked "Not in the video", so it is not the teacher's method. | Always the slope formula m = (y − y₁)/(x − x₁), cross-multiplied into **standard form Ax + By + C = 0** | Switch the site text and the part (b) wording of `mcv4u.power-rule.tangent-slope` to the class method once U1 L5 exists. Meanwhile, accept any equivalent line. Unit tests require standard form. |
| 7 | Power rule | Rule used without proof | Also no proof (a pattern plus a Pascal-triangle hint). The constant-multiple and sum rules **are** proved, and those proofs are marked "*test" | Not a conflict. Add-on V06 covers the two proofs. |
| 8 | Power rule | Simplifies a power of a power first, e.g. 9(x⁴)³ | Same, and also **expands (ax + b)² first**, before the chain rule | Not a conflict. Add a `simplify-first` skill. Once the chain rule is taught, accept either route. |
| 9 | Quotient rule | (f′g − fg′)/g², f = top, g = bottom, f′ and g′ first, g² left unexpanded | Identical formula and naming; denominator "leave factored" | **No conflict.** |
| 10 | Quotient rule | Factoring the numerator is "optional, not required" | The notes say "factor if possible", and test items often print "factored form" | Keep it optional in the lesson, as the video says. Enforce it only when an item prints "factored form". |
| 11 | Quotient rule | No proof | A 5-mark **proof via the product rule** (a·c = b), using the question's letters | Gap. Record add-on V11 after the product-rule video. Do not prove it from first principles or via b·c⁻¹. |
| 12 | Quotient rule | Board title and one aside refer to the product rule, which has no video yet | In class the product rule comes first (Day 5, then Day 6) | Our map has the same order. The callout already covers this until the product-rule video (V08) exists. |
| 13 | Quotient rule (`tangent-slope` skill) | y = mx + b (site text, not the video) | Standard form via the slope formula; for horizontal tangents, set the numerator = 0 after factoring out common factors | Same fix as row 6. Add the `horizontal-tangents` skill. |

**Course-structure difference (not a method conflict):**
- The Drive puts first principles, limit laws and *all* derivative rules into one unit.
- Implicit differentiation and related rates sit in Unit 2.
- Optimization comes *before* curve sketching.
- Trig derivatives come last, as "5.5".

See COURSE_MAP for the full re-mapping.

**Differences between the two Unit 1 note copies.** Follow the second ("extra") copy where they differ:
- check the denominator before using the quotient law;
- factor out a common factor before solving for horizontal tangents;
- substitute x = a into the unexpanded derivative before expanding;
- factor abstract answers, e.g. x³[4g(x) + xg′(x)];
- factor denominators when possible.

---

## 10. Known slips in the source material: never copy them

| Unit | Where | Wrong (as written) | Correct |
|---|---|---|---|
| 1 | Limit of a rational with denominator → 0 | Law 6 applied to 29/0 | Law 6 can't be used. The one-sided limits are ±∞, so the limit DNE. |
| 1 | y = −4/√x | −2x^{−3/2} | **+2x^{−3/2} = 2/√(x³)** |
| 1 | (x² − 3x)(x⁵ + 3) | 7x⁶ − 15x⁵ + 6x − 9 | **7x⁶ − 18x⁵ + 6x − 9** |
| 1 | Horizontal tangent of the quotient example | (−2, 1) | **(−2, −1)** |
| 1 | Day 9 combined example | (20x + 36x + 13) | **(20x² + 30x + 13)** |
| 2 | y″ of (5x − 3)/(2x) | −3/x⁴ | **−3/x³** |
| 2 | Ripple area rate | 24 cm²/s | **24π cm²/s** |
| 2 | Conical reservoir | 27π/64 | **27/(64π) m/min** |
| 2 | Ladder (3 d.p. asked) | not given | **≈ 0.218 m/min** (dy/dt = −1/√21) |
| 2 | Constant-volume cylinder (test) | 3/20 or 1.8π/24 | **3/40 cm/s** |
| 2 | √x + √y = 5 tangent at (9, 4) (a student copy) | 2x − 3y − 6 = 0 | **2x + 3y − 30 = 0** |
| 2 | y″ of (x² + 2)√x (a student copy) | 4x^{1/2} − 1/(4x) | **(15/4)x^{1/2} − 1/(2x^{3/2})** |
| 3 | ln((x + 3)/x³) | denominator x(x + 1) | **x(x + 3)** |
| 3 | log₄(xy) = eˣ | "(ln)" | **(ln 4)** |
| 3 | y″ for Ae^{kx} + Be^{−kx} (a student copy) | −Bk²e^{−kx} | **+Bk²e^{−kx}** |
| 4 | f(−1) for −2x³ + 9x² + 4 | 11 | **15** |
| 4 | River fence maximum area | 8000 | **80 000 m²** |
| 4 | Partitioned pens (test) | A = 3lw (max 250) | **A = 4lw (max ≈ 333.3 m²)**; the dimensions are unchanged |
| 4 | Study-effectiveness derivative | (10 − t) | **(20 − t)** |
| 4 | v = 20 + 10te^{−0.05t} on [0, 40] (other tests) | 74.1 m/s at t = 40 | **≈ 93.6 m/s at t = 20 s** |
| 4 | Wire set-up (a student copy) | (5x² − 6x + 3)/2 | **(7x² − 6x + 3)/4**. Its only critical point is a minimum, so the maximum is at an endpoint. |
| 5 | x⁴, second derivative test | "no local extrema" | **Inconclusive; the FDT gives a local min at (0, 0)** |
| 5 | (x² + 1)/(x + 1) LOA | y = 2x − 1 | **y = x − 1** |
| 5 | −(x + 1)²(x − 3) local min | (1, 0) | **(−1, 0)** |
| 5 | Hole of the test's cubic/quadratic (a student copy) | (1, 0) | **(1, 4)** |
| 5 | POI of −4x³ + 18x² + 3 (a student copy) | (−3/2, 57) | **(3/2, 30)** |
| 5 | f′ of x⁴ + 4x³ (a student copy) | 4x²(x² + 1) | **4x²(x + 3)** |
| 5 | (2x² − x − 1)/(x + 1) LOA (Set 3) | 2x + 1 | **2x − 3** |
| 5.5 | sin³(4x² − 7) | 24 sin²(…)cos(…) | **24x sin²(4x² − 7)cos(4x² − 7)** |
| 5.5 | tan(5x³ + 7x) | "y =" | **y′ =** |

Teachers marked method and layout heavily and accepted several wrong final answers with "ok". Use the test papers for *format*, never for *keys*.
