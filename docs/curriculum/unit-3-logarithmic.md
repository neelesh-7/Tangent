# Unit 3 — Derivatives of Exponential and Logarithmic Functions

Drive folder: "3. Derivatives of Logarithmic Functions" (id `1oe61JZkSmZvJDyuT5ZX11PcPhZ0rfggT`).

**Naming caveat:** the folder says "Logarithmic", but the notes and the test cover **both** exponential (e^x, b^x) and logarithmic (ln x, log_b x) derivatives. The test is titled "Unit 3 Test: Derivatives of Exponential and Logarithmic Functions". On our site, call the unit **"Derivatives of Exponential & Logarithmic Functions"**.

Course code on every page: "MCV 4UI". Pages are headed "Unit 3 Day N". The notes are printed handouts that a student filled in by hand in pencil.

---

## 1. Files read

| File | Drive id | Pages | How read |
|---|---|---|---|
| Derivatives_of_Logarithmic_Functions_Notes.pdf | 16K0tcjjzI5Evhm8-LHc5_ePz_nqsyxxj | 17 | Started with the `read_file_content` text, but the handwriting came out garbled. Downloaded the PDF, rendered each page to PNG (130 dpi full page and 200 dpi half-page crops), and **viewed all 17 pages as images**. Faint areas were zoomed to 250–300 dpi (p.2, p.7, p.10). |
| Derivatives_of_Logarithmic_Functions_Test.pdf | 11W6uB0gxUoSBzOJi4d2ieXjj7pRBiHiV | 4 | Text extraction was garbled, so I downloaded and rendered the file the same way and **viewed all 4 pages as images**. This is a student's graded test, scored 49.5/50, with the teacher's marks in red. |

The folder listing confirmed it holds only these 2 files. Local copies are in `docs/curriculum/raw/unit-3/`: `Notes.pdf`, `Test.pdf`, `notes_pNN.png`, `test_pNN.png`, and `hi/*.png` crops.

---

## 2. Lesson sequence (in the notes' own order)

### Conventions used across the whole unit (read this first)

**A. Two chain-rule layouts are taught, and the test requires each by name.**

1. **"Composition of functions"** layout. Every example sets out these lines in order:
   ```
   let g(x) = <inner>      →  g'(x) = ...
   let f(x) = <outer in x> →  f'(x) = ...
   f'(g(x)) = ...                (sometimes skipped on later days)
   h(x) = f(g(x))     [or y = f(g(x))]
   h'(x) = f'(g(x)) · g'(x)
         = (…)(…)               ← substitute
         = simplified
   ```
   On Day 3 and later the "let" lines are written with arrows, e.g. `let g(x)=5x³+7x → g'=15x²+7`.
2. **"Leibniz notation"** layout. The inner function is written out in the denominator:
   `dy/dx = d[outer(inner)]/d(inner) · d(inner)/dx`. Then the evaluated factors are written on the next line (e.g. `= 1/((5x³+7x)(ln4)) · (15x²+7)`), and then the result is simplified. With three layers they write three fractions, e.g. `d[log₇(4x+1)³]/d(4x+1)³ · d(4x+1)³/d(4x+1) · d(4x+1)/dx`. The left side is written `dy/dx` or `d[h(x)]/dx`.

**B. Summary rules use the word "stuff"** for the inner function, e.g. `d(e^stuff)/dx = stuff'·e^stuff`. In the general Day 1 summary the inner derivative goes **first**: `y' = g'(x)·e^{g(x)}` and `d(e^{g(x)})/dx = dg/dx · e^{g(x)}`.

**C. Final-answer conventions** (all required on the test):
- exact values, no decimals
- factored form (take out common factors such as e^{4x}, 5x², 2)
- a single fraction
- "natural logarithms only", meaning log_b is converted with change of base
- tangent lines in **standard form Ax + By + C = 0**
- word problems end with a concluding sentence or "∴" statement

**D. Implicit differentiation is used without being introduced.** The notes use it from Day 2 onward, e.g. `d(e^y)/dy · dy/dx`. It must have been taught in an earlier unit (see §4).

**E. Notation:** f'(x), y', g'(x), h'(x), dy/dx, d[ ]/dx, and g''(x) on the test. Log notation: `log_b x`, `ln x`, and `log x` for base 10. No lim h→0 or first-principles work appears anywhere in this unit.

---

### Day 1 — "The Number "e"" (pp.1–3) and "The Number "e" – Background" (p.4)

The Background page is part of Day 1 but sits **after** the Leibniz page in the packet.

**Learning goals:** know what e is, see that e^x is its own derivative, and differentiate e^{g(x)} with both chain-rule layouts.

**Facts and definitions (p.1):**
- e is called Euler's number, after Leonhard Euler (Swiss, 1707–1783). It is irrational, e ≈ 2.718.
- The notes recall the graph of an exponential b^x with b > 1.

**Activity (p.1):** graph y = e^x from a table of values to 3 decimal places:

| x | −2 | −1 | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|
| y | 0.135 | 0.368 | 1 | 2.718 | 7.389 | 20.086 |

The plotted graph shows the horizontal asymptote y = 0. Next, tangent slopes are checked in Desmos (link on p.1: desmos.com/calculator/ega7smejb2):
- at x = 0, m = 1
- at x = 1, m = 2.718
- at x = 2, m = 7.389

**Property (p.2):** f(x) = e^x "is its own derivative": f(0) = 1 = f'(0), f(1) = 2.718 = f'(1), f(2) = 7.389 = f'(2), …, so f(x) = e^x = f'(x).
- Rule: **If f(x) = e^x, then f'(x) = e^x**. The notes mark this "(not required to prove)".
- **This differs from the common alternative.** There is no limit proof such as lim_{h→0}(e^h − 1)/h = 1. The rule is accepted from the numeric slope evidence.

**Worked examples, composition-of-functions layout (p.2):**
1. h(x) = e^{4x}:
   - let g(x) = 4x and f(x) = e^x
   - g'(x) = 4, f'(x) = e^x, f'(g(x)) = e^{4x}
   - h(x) = f(g(x)), so h'(x) = f'(g(x))·g'(x) = (e^{4x})(4) = **4e^{4x}**
2. h(x) = e^{4x²+5x}:
   - let g(x) = 4x²+5x and f(x) = e^x
   - g'(x) = 8x+5, f'(x) = e^x, f'(g(x)) = e^{4x²+5x}
   - h'(x) = f'(g(x))·g'(x) = **(e^{4x²+5x})(8x+5)**. The answer is left in this form.

**Worked examples, Leibniz layout (p.3):**
1. h(x) = e^{4x}: d[h(x)]/dx = d(e^{4x})/d(4x) · d(4x)/dx = **4e^{4x}**
2. y = 3e^{x⁴}:
   - dy/dx = d(3e^{x⁴})/d(x⁴) · d(x⁴)/dx
   - = 3e^{x⁴}·4x³ = e^{x⁴}(12x³) = **12x³e^{x⁴}**
3. h(x) = e^{4x²+5x}: d(e^{4x²+5x})/d(4x²+5x) · d(4x²+5x)/dx = **(e^{4x²+5x})(8x+5)**
4. y = 5x³e^{2x}, which needs the **product rule plus the Leibniz chain**:
   - dy/dx = d(5x³)/dx · e^{2x} + 5x³ · d(e^{2x})/d(2x) · d(2x)/dx
   - = 15x²e^{2x} + 10x³e^{2x} = **5x²e^{2x}(3 + 2x)**. Note the factored final answer.

**SUMMARY box (p.3):** If y = e^{g(x)} then y' = g'(x)·e^{g(x)}, or d(e^{g(x)})/dx = dg/dx · e^{g(x)}.

**Background (p.4):** "Find the accumulated amount of $1 invested for 1 year at 100% per annum" using A = P(1+i)^n with P = 1 and i = 1/n:

| Compounding | n | A |
|---|---|---|
| annually | 1 | 2 |
| semi-annually | 2 | 2.25 |
| monthly | 12 | 2.6130352… |
| bi-weekly | 26 | 2.66778496… |
| weekly | 52 | 2.69259695… |
| daily | 365 | 2.71456747… |
| hourly | 8760 | 2.71812666… |
| by the minute | 525600 | 2.718268… |

Points the notes make:
- The differences shrink toward 0, so there is a limiting value.
- "No simple proof" exists that the limit exists, but it can be shown to be irrational, like π and √2.
- e = 2.718281828459…, which you get on a calculator with the e^x key at x = 1.
- Boxed: **lim_{x→+∞} (1 + 1/x)^x = e**, described as "a fundamental limit of Calculus". It can also be written **lim_{t→0} (1 + t)^{1/t} = e**.
- This page is enrichment only. No test question uses it.

---

### Day 2 — "The Natural Logarithm and Derivative" (pp.5–8)

**Learning goals:** define ln x as the inverse of e^x, prove d/dx ln x = 1/x, differentiate ln(g(x)), and use log laws to simplify before differentiating.

**1. Graph y = e^x and its inverse (p.5).**
- Two tables: the e^x values from Day 1, and the same table with x and y swapped.
- One graph shows both curves, with asymptotes y = 0 for e^x and x = 0 for ln x.

**Definitions (p.5):**
- The inverse of y = 2^x is y = log₂x.
- The inverse of y = e^x is y = log_e x.
- log_e x is written **ln x** (pronounced "lawn") and is called the **natural logarithm**.

**2. Proof that d/dx ln x = 1/x (p.6).** The notes flag it: **"NOTE: This proof may be on the test"**. It is done by implicit differentiation:
1. y = ln x, so y = log_e x, so e^y = x
2. d(e^y)/dx = d(x)/dx
3. d(e^y)/dy · dy/dx = d(x)/dx
4. e^y · dy/dx = 1
5. dy/dx = 1/e^y = 1/x
6. ∴ if y = ln x, dy/dx = 1/x

This **differs from the common alternatives**, which are a limit proof or the inverse-function derivative formula.

**3. Differentiate y = ln(5x³+7x) in both layouts (p.6).**
- (a) Composition:
  - let g(x) = 5x³+7x and f(x) = ln x
  - g'(x) = 15x²+7, f'(x) = 1/x, f'(g(x)) = 1/(5x³+7x)
  - y = f(g(x)), so y' = f'(g(x))·g'(x) = **(15x²+7)/(5x³+7x)**
- (b) Leibniz: dy/dx = d[ln(5x³+7x)]/d(5x³+7x) · d(5x³+7x)/dx = 1/(5x³+7x) · (15x²+7) = **(15x²+7)/(5x³+7x)**
- General rule: if y = ln[g(x)] then **y' = g'(x)/g(x)**, or d(ln(g(x)))/dx = d[ln(g(x))]/d[g(x)] · d[g(x)]/dx.

**4. Differentiate (p.7).** Parts a–c are written in one line using the stuff'/stuff rule.
- a) y = ln(5x): dy/dx = 5/(5x) = **1/x**
- b) y = ln(x²+5x+2): **(2x+5)/(x²+5x+2)**
- c) y = ln(x²+e^x): **(2x+e^x)/(x²+e^x)**
- d) y = (ln x²)/(3x), using the **quotient rule**:
  - dy/dx = [ (2x/x²)·3x − (ln x²)·3 ] / (3x)²
  - = (6 − 3 ln x²)/(9x²) = 3(2 − ln x²)/(3(3x²)) = **(2 − ln x²)/(3x²)**
  - ln x² is *not* rewritten as 2 ln x.
- e) Redo y = ln(5x) "using LOG LAWS":
  - y = ln(5) + ln(x)
  - dy/dx = 0/5 + 1/x = **1/x**
  - The derivative of the constant ln 5 is written as "0/5", which applies stuff'/stuff to the constant 5.
- f) y = ln((x+3)/x³), done **two ways**:
  - *Using log laws:*
    - y = ln(x+3) − 3 ln x
    - dy/dx = 1/(x+3) − 3/x = [x − 3(x+3)]/(x(x+3)) = **(−2x−9)/(x(x+3))**
    - Slip in the notes: the last line's denominator is written x(x+1). The other method confirms x(x+3).
  - *Without log laws:*
    - y' = [ (1·x³ − (x+3)(3x²))/(x³)² ] ÷ [(x+3)/x³]. This is the quotient rule for the inside, divided by the inside.
    - = (x³ − 3x³ − 9x²)/x⁶ · x³/(x+3) = (−2x³ − 9x²)/(x³(x+3)) = x²(−2x−9)/(x³(x+3)) = **(−2x−9)/(x(x+3))**
  - Lesson: log laws make the work much shorter.

**Summary box (p.8), "In general":**
- d(e^x)/dx = e^x
- d(e^stuff)/dx = stuff'·e^stuff
- d(ln x)/dx = 1/x
- d(ln stuff)/dx = stuff'/stuff

**"Important values to remember" (p.8):**
- ln e = 1
- ln 1 = 0
- d(ln e)/dx = 0, with "constant" written over ln e. **Warning: ln e is a constant, so its derivative is 0.**

---

### Day 3 — "Derivative of the Exponential Function" (pp.9–10)

**Learning goals:** derive d/dx b^x = b^x ln b, apply it to b^{g(x)} in both layouts, and use it with the product rule.

**1. If y = b^x (b a constant, b > 0), find dy/dx (p.9).** Handwritten note: **"fair for test"**. The method takes ln of both sides and then differentiates implicitly:
1. y = b^x
2. ln y = ln b^x
3. ln y = x·ln b, with ln b labelled "constant"
4. d(ln y)/dy · dy/dx = ln b · d(x)/dx
5. (1/y)·dy/dx = ln b
6. dy/dx = y ln b = **b^x(ln b)**

Leibniz form: d[b^x]/dx = b^x(ln b).
- This **is** the logarithmic-differentiation idea, but the notes never name it or teach it as a general technique. Functions like x^x are never shown.
- **It differs from the common alternative** of rewriting b^x = e^{x ln b}.

**2. Differentiate y = 7^{5x³+7x} (p.9).**
- (a) Composition:
  - let g(x) = 5x³+7x → g' = 15x²+7
  - let f(x) = 7^x → f' = 7^x ln 7
  - y = f(g(x)), so y' = f'(g(x))·g'(x) = **(7^{5x³+7x})(ln 7)(15x²+7)**
- (b) Leibniz: dy/dx = d[7^{5x³+7x}]/d(5x³+7x) · d(5x³+7x)/dx = **(7^{5x³+7x})(ln 7)(15x²+7)**
- Conclusion: ∴ if y = b^{f(x)}, y' = b^{f(x)} · ln b · f'(x)

**3. For the given functions, find dy/dx (p.10).**
- a) y = 6^x: (6^x)(ln 6) = **(ln 6)(6^x)**
- b) y = 8^{2x−3}: d(8^{2x−3})/d(2x−3) · d(2x−3)/dx = (8^{2x−3})(ln 8)(2) = **2(ln 8)(8^{2x−3})**
- c) y = 2^{x³}: Leibniz gives (2^{x³})(ln 2)(3x²) = **(ln 2)(2^{x³})(3x²)**
- d) y = 7^{ln x}: d(7^{ln x})/d(ln x) · d(ln x)/dx = (7^{ln x})(ln 7)(1/x) = **(7^{ln x})(ln 7)/x**
- e) y = 7^{ln x²}: (7^{ln x²})(ln 7)(2/x) = 2(7^{ln x²})(ln 7)/x = **2 ln 7 (7^{ln x²})/x**
- f) y = 3^x ln x, using the **product rule** and then a **"single fraction"** final answer:
  - dy/dx = d(3^x)/dx · ln x + 3^x · d(ln x)/dx = (3^x)(ln 3)(ln x) + (3^x)(1/x)
  - = [3^x(x ln 3 · ln x) + 3^x]/x = **(3^x/x)[(ln 3)(x)(ln x) + 1]**
- Pattern: the constant factor (ln b, or a number) is written first in the final answer.

**Summary (p.10):**
- d(e^x)/dx = e^x·1
- d(e^stuff)/dx = stuff'·e^stuff
- d(b^x)/dx = b^x·ln b·1
- d(b^stuff)/dx = b^stuff·ln b·stuff', with the note "all exponentials follow this rule"

---

### Day 4 — "Derivative of the Logarithmic Function" (pp.11–14)

**Learning goals:** differentiate log_b x and log_b(g(x)), combine them with the product and chain rules, evaluate a derivative at a point, and write a tangent line equation.

**Recall (p.11):** change of base, log_a M = log_c M / log_c a, where c can be any base c > 0 (often 10). Example: log₇13 = log 13/log 7 = ln 13/ln 7.

**1. Differentiate y = log_b x by three methods (p.11).**
1. Change of base, then constant multiple:
   - y = ln x/ln b = (1/ln b)·ln x, with 1/ln b labelled "constant"
   - y' = **1/(x ln b)**
2. Change of base, then **quotient rule**:
   - y' = [(1/x)·ln b − ln x·0]/(ln b)²
   - = (1/x)·ln b·1/(ln b)² = **1/(x ln b)**
3. Exponential form, then implicit differentiation:
   - b^y = x
   - d(b^y)/dy · dy/dx = d(x)/dx
   - (b^y)(ln b)·dy/dx = 1
   - dy/dx = 1/((b^y)(ln b)) = **1/(x ln b)**

Conclusion: if f(x) = log_b x then **f'(x) = 1/(x ln b)**. Leibniz form: d[log_b x]/dx = 1/(x ln b).

**2. Differentiate y = log₄(5x³+7x) (p.12).**
- (a) Composition:
  - let g(x) = 5x³+7x → g'(x) = 15x²+7
  - let f(x) = log₄(x) → f'(x) = 1/(x ln 4)
  - y = f(g(x)), so y' = f'(g(x))·g'(x) = 1/((5x³+7x)(ln 4)) · (15x²+7) = **(15x²+7)/((5x³+7x)(ln 4))**
- (b) Leibniz: d[log₄(5x³+7x)]/d(5x³+7x) · d(5x³+7x)/dx, which gives the same result.

**3. Differentiate the given functions (p.12).**
- a) y = log₂x: y' = **1/(x ln 2)**
- b) y = log₅(3x+2): y' = **3/((3x+2)(ln 5))**
- c) y = log(x⁸−1), where log means base 10: y' = **8x⁷/((x⁸−1)(ln 10))**
- d) y = log₇(4x+1)³, using the Leibniz **triple chain**. The log power law is *not* used:
  - dy/dx = d[log₇(4x+1)³]/d(4x+1)³ · d(4x+1)³/d(4x+1) · d(4x+1)/dx
  - = 1/((4x+1)³(ln 7)) · 3(4x+1)²(4)
  - = 12(4x+1)²/((4x+1)³(ln 7)) = **12/((4x+1)(ln 7))**

**4. Given g(x) = x³ log₂(√(x²+4)), find g'(2) (p.13).** The notes simplify with log laws **first**.
- Rewrite g(x) = x³ log₂(x²+4)^{1/2} = ½(x³ log₂(x²+4)).
- Differentiate with the product rule inside the ½, plus a Leibniz chain for the log:
  - d[g(x)]/dx = ½( d(x³)/dx·log₂(x²+4) + x³·d(log₂(x²+4))/d(x²+4)·d(x²+4)/dx )
  - = ½((3x²)(log₂(x²+4)) + (x³)(2x/((x²+4)(ln 2))))
  - = (3/2)x² log₂(x²+4) + x⁴/((x²+4)(ln 2))
- Evaluate at x = 2:
  - g'(2) = (3/2)(2)² log₂(8) + 2⁴/((8)(ln 2)) = 6 log₂8 + 16/(8 ln 2)
  - = 18 + 2/ln 2 → **(18 ln 2 + 2)/ln 2**. Uses log₂8 = 3 exactly.

**5. Equation of the tangent to y = 2^x log₂(x⁴) at x = 1 (p.13).**
- Point: y = (2¹)(log₂1⁴) = (2)(0) = 0, so the point is (1, 0).
- Rewrite with the power law: y = 4(2^x)(log₂x).
- Differentiate: y' = 4((2^x·ln 2)(log₂x) + (2^x)(1/(x ln 2))).
- Substitute x = 1: 4(2·ln 2·0 + 2/ln 2) = 4(2/ln 2) = 8/ln 2, so **m = 8/ln 2**.
- Line, using the **slope formula** rather than y = mx + b:
  - 8/ln 2 = (y − 0)/(x − 1)
  - 8(x − 1) = y ln 2
  - 8x − 8 = y ln 2
  - **8x − y ln 2 − 8 = 0**

**Summary (p.14):**
- d(ln x)/dx = 1/x
- d(ln(stuff))/dx = stuff'/stuff
- d(log_b x)/dx = 1/(x ln b)
- d(log_b(stuff))/dx = stuff'/(stuff·ln b)

---

### Day 5 — "Derivative of Exponential and Logarithmic Functions-Recap" (pp.15–17)

**Learning goals:** compare methods, with and without log laws, and apply implicit differentiation to equations that contain exponentials and logs.

**1. Differentiate y = ln((x+5)/(2x³)) (p.15).**
- *Method 1* (direct: the quotient rule for the inside, times the reciprocal of the inside):
  - y' = [2x³ − (x+5)(6x²)]/(2x³)² · 2x³/(x+5)
  - = (2x³ − 6x³ − 30x²)/(2x³)² · 2x³/(x+5)
  - = (−4x³ − 30x²)/(2x³(x+5)) = 2x²(−2x−15)/(2x³(x+5)) = **(−2x−15)/(x(x+5))**
- *Method 2* (log laws):
  - y = ln(x+5) − ln(2x³)
  - y' = 1/(x+5) − 6x²/(2x³) = [2x³ − 6x²(x+5)]/((x+5)(2x³)) = (2x³ − 6x³ − 30x²)/((x+5)(2x³))
  - … = **(−2x−15)/(x(x+5))**
  - In method 2 they keep 6x²/(2x³) unsimplified before taking the common denominator.

**2. Find dy/dx given e^{xy} = x + y, using Leibniz notation (p.16).**
1. d[e^{xy}]/d(xy) · d(xy)/dx = d(x)/d(x) + dy/dx
2. d[e^{xy}]/d(xy) · [d(x)/dx·y + x·dy/dx] = d(x)/dx + dy/dx. The product rule is written out in full.
3. e^{xy}(y + x·dy/dx) = 1 + dy/dx
4. ye^{xy} + xe^{xy}·dy/dx = 1 + dy/dx
5. xe^{xy}·dy/dx − dy/dx = 1 − ye^{xy}. The dy/dx terms are moved to the left and the others to the right.
6. dy/dx·(xe^{xy} − 1) = 1 − ye^{xy}. Factor out dy/dx.
7. **dy/dx = (1 − ye^{xy})/(xe^{xy} − 1)**

**3. Find dy/dx given log₄(xy) = e^x, using Leibniz notation (p.17).**
- *Method 1* (chain through xy):
  1. d[log₄(xy)]/d(xy) · d(xy)/dx = d[e^x]/dx
  2. d[log₄(xy)]/d(xy) · [d(x)/dx·y + x·dy/dx] = d(e^x)/dx
  3. (1/(xy ln 4))(y + x·dy/dx) = e^x
  4. y + x·dy/dx = (ln 4)xye^x
  5. x·dy/dx = (ln 4)xye^x − y
  6. **dy/dx = ((ln 4)xye^x − y)/x**
  - The notes write "(ln)" with the 4 missing in this method. That is a slip.
- *Method 2* (log product law first):
  1. log₄(x) + log₄(y) = e^x
  2. d[log₄x]/dx + d[log₄y]/dy · dy/dx = e^x
  3. 1/(x ln 4) + (1/(y ln 4))·dy/dx = e^x
  4. (y + x·dy/dx)/((xy) ln 4) = e^x
  5. y + x·dy/dx = (ln 4)xye^x
  6. **dy/dx = ((ln 4)xye^x − y)/x**
  - The answer is not simplified further to (ln 4)ye^x − y/x.

---

### Worked-example count

- **30 differentiation exercises:** Day 1: 6, Day 2: 7, Day 3: 7, Day 4: 7, Day 5: 3. Several are shown 2–3 ways.
- **3 derivations:** d/dx ln x, d/dx b^x, and d/dx log_b x (by 3 methods).
- **4 numeric/graphing activities:** the e^x table and slopes, compound interest → e, the inverse graph, and the change-of-base example.

**Total: about 37 worked items.**

---

## 3. Test analysis — "Unit 3 Test: Derivatives of Exponential and Logarithmic Functions"

**Format:**
- 4 pages, **11 numbered questions (16 parts), 50 marks**. The sample copy scored 49.5/50.
- **No achievement-chart labels.** There are no K/U, APP, TIPS or COMM headings. Marks appear in brackets, e.g. [3], beside each question.
- **No time is stated.**
- **No formula sheet.**
- Instructions (paraphrased): answer in the space provided; show good mathematical form; work must be shown for full marks; give **exact** answers; **no calculators**.

**Mark distribution:**

| Q | Marks | Type | Method demanded |
|---|---|---|---|
| 1a, 1b | 3 (together) | Evaluate log expressions *without differentiating* | Log laws plus ln 1 = 0, ln e = 1 |
| 2a, 2b | 2 (together) | One-line derivatives: k·e^{poly}; ln(constant·x) | Summary rules |
| 2c, 2d | 2 (together) | One-line derivatives: log_b(poly); b^{linear} | Summary rules |
| 3 | 3 | b^{linear} | **Must use composition of functions**, "all necessary steps and proper notation as shown in class" |
| 4 | 3 | log_b(quadratic) | **Must use Leibniz notation**, final answer **factored** |
| 5a | 3 | (x + ln x)^n | Chain rule; **single fraction, factored** |
| 5b | 4 | ln(linear/linear) | Log laws (expected); **single fraction, factored** |
| 5c | 4 | b^x · log_b(kx) | Product rule; **natural logs only, factored** |
| 6 | 5 | Second derivative of e^{kx}(linear) | Product rule twice; **factored** |
| 7 | 5 | Implicit: b^x + c^y = y^n | **Implicit differentiation in Leibniz notation "as demonstrated in class"** |
| 8 | 5 | Tangent line to e^x/(quadratic) at x = a | Quotient rule; **standard form** |
| 9 | 3 | Motion: s(t) with an e^{−t/k} term, velocity at given t | v = s', exact value with units |
| 10 | 6 | Points with horizontal tangents on x·(ln x)^n | y' = 0, factor, solve ln x = c |
| 11 | 2 | Show that y'' = k²y for y = Ae^{kx} + Be^{−kx} | Proof by differentiating twice |

Total: 3+2+2+3+3+3+4+4+5+5+5+3+6+2 = **50**.

**Question types.** Each type below has a *parallel* example with my own numbers, solved the way the test expects.
1. **Evaluate without differentiating.** The pattern is ln(1)^k and ln(e·√e).
   - Parallel: ln(e⁴) = 4 ln e = 4.
   - Parallel: ln(e·∛e) = ln e + ln e^{1/3} = 1 + 1/3 = 4/3.
2. **Quick derivatives, about 1 mark each.** Patterns: a constant times e^{x²}; ln(πx), a trap where the constant vanishes so the answer is 1/x; log₅(cubic − constant); b^{linear}.
   - y = 3e^{x³} → y' = 9x²e^{x³}
   - g(x) = ln(7x) → g'(x) = 1/x
   - y = log₃(x⁴+2) → y' = 4x³/((x⁴+2) ln 3)
   - f(x) = 5^{2x+1} → f'(x) = (2 ln 5)(5^{2x+1})
3. **Composition-of-functions layout required.** Parallel: h(x) = 9^{4x+3}.
   - let f(x) = 9^x → f'(x) = (9^x)(ln 9)
   - let g(x) = 4x+3 → g'(x) = 4
   - h(x) = f(g(x)); h'(x) = f'(g(x))·g'(x) = (9^{4x+3})(ln 9)(4)
   - ∴ h'(x) = (4 ln 9)(9^{4x+3})
4. **Leibniz layout required, factored answer.** The test's quadratic has a derivative with a common factor of 2. Parallel: y = log₃(2x²+6x−5).
   - dy/dx = d[log₃(2x²+6x−5)]/d(2x²+6x−5) · d(2x²+6x−5)/dx
   - = 1/((2x²+6x−5) ln 3) · (4x+6) = (4x+6)/((2x²+6x−5) ln 3)
   - = **2(2x+3)/((2x²+6x−5) ln 3)**
   - **Marking evidence:** the sample lost **0.5** because the line after the Leibniz setup showed only the outer factor 1/((…)ln 5) and left out "·(6x+2)". The teacher wrote the missing factor in red. Every substitution line must show *all* factors.
5. **Mixed rules with simplification requirements.**
   - a) Parallel: f(x) = (x² + ln x)⁵ → 5(x²+ln x)⁴(2x + 1/x) = **5(x²+ln x)⁴(2x²+1)/x**.
   - b) Parallel: y = ln((4x−1)/(x+3)).
     - Rewrite as ln(4x−1) − ln(x+3), giving y' = 4/(4x−1) − 1/(x+3).
     - = [4(x+3) − (4x−1)]/((4x−1)(x+3)) = **13/((4x−1)(x+3))**.
     - The test's version also collapses to a constant numerator.
   - c) Parallel: y = 2^x log₂(3x).
     - y' = (2^x)(ln 2)(log₂3x) + (2^x)(1/(x ln 2)). Note that d/dx log₂(3x) = 3/(3x ln 2) = 1/(x ln 2).
     - Change of base: = (2^x)(ln 2)(ln 3x/ln 2) + 2^x/(x ln 2).
     - Common denominator: = [x(2^x)(ln 2)(ln 3x) + 2^x]/(x ln 2) = **2^x[x(ln 2)(ln 3x) + 1]/(x ln 2)**.
6. **Second derivative, factored.** Parallel: g(x) = e^{2x}(3 − x).
   - g' = 2e^{2x}(3−x) + e^{2x}(−1) = 6e^{2x} − 2xe^{2x} − e^{2x} = e^{2x}(5−2x)
   - g'' = 2e^{2x}(5−2x) + e^{2x}(−2) = e^{2x}(8 − 4x) = **4e^{2x}(2 − x)**
   - The sample labels each product-rule piece f', g, f, g' above the terms. It expands, collects, factors e^{kx} after g', and then repeats.
7. **Implicit differentiation with exponentials.** Parallel: 5^x + 3^y = y².
   - d[5^x]/dx + d[3^y]/dy·dy/dx = d[y²]/dy·dy/dx
   - (5^x)(ln 5) + [(3^y)(ln 3)]dy/dx = (2y)dy/dx
   - (5^x)(ln 5) = dy/dx[2y − (3^y)(ln 3)]
   - **dy/dx = (5^x)(ln 5)/(2y − (3^y)(ln 3))**
8. **Tangent line in standard form.** Parallel: f(x) = e^x/(x+1) at x = 1.
   - Point: f(1) = e/2, so the point is (1, e/2).
   - f'(x) = [e^x(x+1) − e^x(1)]/(x+1)² = xe^x/(x+1)², so f'(1) = e/4 and m = e/4.
   - Line: e/4 = (y − e/2)/(x − 1) → e(x−1) = 4(y − e/2) → ex − e = 4y − 2e → **ex − 4y + e = 0**.
   - In the test's version, the numerator factors as a perfect square (x−1)².
   - The answer ends with a sentence: "The equation of the tangent at the point where x = … is …".
9. **Motion with exponentials.** Parallel: s(t) = 50(t/5 − 1 + e^{−t/5}) and the velocity at t = 10.
   - v(t) = 50(1/5 − (1/5)e^{−t/5}) = 10(1 − e^{−t/5})
   - v(10) = 10(1 − e^{−2}) = **10 − 10/e² m/s**
   - The answer ends with a sentence and units.
10. **Horizontal tangents.** Parallel: y = x(ln x)².
    - y' = (ln x)² + x·2(ln x)(1/x) = (ln x)² + 2 ln x
    - Horizontal tangent means m = 0: 0 = (ln x)(ln x + 2)
    - So ln x = 0 → x = 1, or ln x = −2 → x = e^{−2}
    - y-values: y(1) = 0 and y(e^{−2}) = e^{−2}(−2)² = 4e^{−2}
    - **Points (1, 0) and (1/e², 4/e²)**. The sample also sketches the curve and ends with a concluding sentence.
11. **"Show that" with exponential solutions of a differential equation.** Parallel: y = Ae^{2x} + Be^{−x}; show y'' − y' − 2y = 0.
    - y' = 2Ae^{2x} − Be^{−x} and y'' = 4Ae^{2x} + Be^{−x}
    - Substitute: 4Ae^{2x} + Be^{−x} − 2Ae^{2x} + Be^{−x} − 2Ae^{2x} − 2Be^{−x} = 0 ∴ shown.
    - The test version ends by factoring k² and writing "= k²y (∵ y = …)".

**What earns communication / "form" marks.** None are labelled separately, but these patterns show up:
- method-named questions (Q3 composition, Q4 and Q7 Leibniz) carry the phrase "as shown/demonstrated in class"
- complete substitution lines, so no factor is skipped (see the 0.5 deduction on Q4)
- required final forms: factored, single fraction, natural logs only, standard form, exact
- "∴" concluding statements and sentences for Q8–Q10
- units (m/s) in Q9

**Exponentials vs logs on the test:**
- Exponential functions (e^x and b^x) are heavily included. Q2a, 2d, 3, 6, 7, 8, 9 and 11 are exponential-based. Q1, 2b, 2c, 4, 5a, 5b and 10 are log-based. Q5c mixes both.
- ln and log_b derivatives are tested through the summary rules, with log laws used to simplify first.
- **Logarithmic differentiation** (taking ln of both sides to differentiate functions like x^x or long products) is **not tested** and not taught as a technique.
- The proofs flagged in the notes (d/dx ln x "may be on the test"; the b^x derivation "fair for test") are **not on this particular test**, but they could appear on another version.

---

## 4. Prerequisites and beyond-curriculum topics

**Assumed from earlier units of this course.** These are used without re-teaching:
- The chain rule in both layouts ("composition of functions" f'(g(x))·g'(x) and the Leibniz chain), plus the power, product and quotient rules. This connects to our existing videos on the power and quotient rules.
- **Implicit differentiation**: d(y-term)/dy · dy/dx, collecting dy/dx terms, and factoring dy/dx out. It is used from Day 2 and must come from an earlier unit; check the Unit 2 notes.
- Second derivatives (test Q6 and Q11).
- Position → velocity, v(t) = s'(t) (test Q9).
- Tangent line equations, including the point-slope/slope-formula layout and standard form Ax + By + C = 0, and the fact that a horizontal tangent has slope 0.

**Assumed from earlier courses** (MHF4U Advanced Functions, MCR3U):
- exponential and logarithmic functions and their graphs, asymptotes, and the inverse relationship
- log laws: product, quotient and power
- the change-of-base formula
- exact evaluation (ln 1 = 0, ln e = 1, ln √e = ½, log₂8 = 3)
- solving ln x = c → x = e^c
- compound interest A = P(1+i)^n
- factoring, rational expressions, common denominators, and complex fractions

**Beyond, or at the edge of, the Ontario MCV4U expectations** (based on my reading of the 2007 curriculum):
- The curriculum covers e, f(x) = e^x and f'(x) = e^x, ln x as the inverse of e^x, and d/dx a^x = a^x ln a. It also covers the product and chain rules with exponential functions.
- **Derivatives of ln x and log_b x**, including their proofs, are *not* listed as expectations. They are a common classroom extension, and this teacher tests them heavily.
- **Implicit differentiation** is not an MCV4U expectation either. Here it is a tested core skill (Q7).
- The quotient rule is also only implicit in the curriculum, which expects rational functions to be handled as products.
- The limit definition of e and the compound-interest background are enrichment.
- Recommendation: keep all of these in our course because this teacher teaches and tests them, but tag them "extension" in the outline.

---

## 5. Skills a practice generator needs

Difficulty is on a 1–5 scale. "Mirror" names the exact layout to reproduce.

| # | Skill | Difficulty | Method to mirror |
|---|---|---|---|
| S1 | Evaluate log expressions exactly (ln 1^k, ln e^k, ln(e^a·ⁿ√e), log_b of a power of b) | 1–2 | Expand with log laws → use ln e = 1 and ln 1 = 0. "Do not differentiate." |
| S2 | d/dx of k·e^{g(x)} with polynomial g | 1–2 | stuff'·e^stuff; write the coefficient first, e.g. (−10x)(e^{x²}) or 12x³e^{x⁴} |
| S3 | d/dx of b^{g(x)}, including b^{ln x} and b^{ln x²} | 1–3 | b^stuff·ln b·stuff'; final form (constant·ln b)(b^{g}) |
| S4 | d/dx of ln(g(x)), including the ln(kx) → 1/x trap and ln(x² + e^x) | 1–2 | stuff'/stuff |
| S5 | d/dx of log_b(g(x)), including base-10 "log" → ln 10 | 1–3 | stuff'/(stuff·ln b); factor the numerator if possible |
| S6 | **Composition-of-functions layout** for e^{g}, b^{g}, ln g, log_b g | 2 | The exact line sequence in §2 Convention A.1 (let g, let f, g', f', h = f(g(x)), h' = f'(g(x))·g'(x), substitute, simplify, ∴) |
| S7 | **Leibniz chain layout**, including a 3-layer chain like log_b(linear)^n | 2–3 | d[outer]/d(inner) · d(inner)/dx, then a substitution line with **all** factors, then simplify and factor |
| S8 | Log laws before differentiating: ln or log_b of quotients, products, powers, roots | 2–4 | Expand first, differentiate term by term, combine into a single fraction, factor. Optionally show the "without log laws" route for comparison. |
| S9 | Product rule with exp/log: x^n e^{kx}, b^x ln x, b^x log_b(kx), e^{kx}(linear) | 2–4 | Write d(u)/dx·v + u·d(v)/dx, then factor the common exponential. With a "natural logs only" instruction, use change of base and a single fraction. |
| S10 | Quotient rule with exp/log: (ln x²)/(kx), e^x/(x²+1) | 3–4 | [u'v − uv']/v², factor the numerator (watch for a perfect square), keep the denominator as [(…)]² |
| S11 | Power of a function containing ln: (x + ln x)^n, (x² + ln x)^n | 2–3 | Leibniz chain → combine 1 + 1/x into a single fraction → factored |
| S12 | Second derivative of e^{kx}·(linear), factored | 3–4 | Product rule → expand → factor e^{kx} → repeat |
| S13 | Implicit differentiation with exponentials and logs: b^x + c^y = y^n; e^{xy} = x + y; log_b(xy) = e^x | 3–5 | Leibniz: d[f(y)]/dy·dy/dx, with the product rule written out for xy. Move dy/dx terms to one side, factor dy/dx, divide. For log_b(xy), show both methods (chain through xy, or the log product law first). |
| S14 | Evaluate a derivative at a point, f'(a), exactly | 3–4 | Simplify with log laws **before** differentiating (√ → ½ power, a power inside a log → coefficient), differentiate, substitute, use exact log values, give one fraction, e.g. (18 ln 2 + 2)/ln 2 |
| S15 | Tangent line in **standard form** to an exp/log curve at x = a | 3–4 | Find the point, then m = f'(a), then m = (y − y₁)/(x − x₁), cross-multiply, rearrange to Ax + By + C = 0 (coefficients may contain e or ln), and finish with a concluding sentence |
| S16 | Horizontal tangents on x(ln x)^n, x^n e^{kx} and similar curves | 4–5 | Set y' = 0, factor out a power of ln x, solve each factor (ln x = c → x = e^c), find the y-values, state the points, and finish with a sentence |
| S17 | Motion with exponential decay: s(t) → v(t) at a given t | 2–3 | Differentiate term by term, factor, substitute, give the exact answer (e.g. 40 − 40/e⁵) with m/s and a sentence |
| S18 | "Show that" / proofs: y = Ae^{kx} + Be^{−kx} satisfies y'' = k²y; derive d/dx ln x (from e^y = x), d/dx b^x (from ln of both sides), d/dx log_b x (3 ways) | 3–5 | Exactly the steps in §2. The ln x proof and the b^x derivation are flagged as test-eligible. |
| S19 | Conceptual: e as the limit of (1 + 1/n)^n via compound interest; e^x as its own derivative from a table of slopes | 1–2 | Fill tables, observe convergence. Low priority, and good for a concept video. |

**Suggested videos for the teacher,** in order:
1. e and d/dx e^x
2. Chain rule with e^{g(x)}: composition layout vs Leibniz layout
3. ln x: definition, the proof of d/dx ln x, and ln(stuff)
4. Log laws before differentiating
5. d/dx b^x: derivation and b^stuff
6. d/dx log_b x: 3 methods and log_b(stuff)
7. Product/quotient mixes, f'(a), and tangent lines in standard form
8. Implicit differentiation with exp/log
9. Applications: horizontal tangents, motion, "show that" problems
