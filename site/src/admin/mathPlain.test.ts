/**
 * Content markdown as plain text with readable maths (mathPlain.ts), for the admin area's places
 * that hold only text: the analytics mistake tooltip and the re-timing rows. The labels are the
 * course's own (the generators' mistake labels, the notes' prompts, the callouts), and none may
 * keep a dollar sign, a backslash, a TeX brace or a command's name, or write a fraction that means
 * something else.
 */
import { describe, expect, it } from 'vitest'
import { skills } from '../content'
import { mcv4u } from '../content/mcv4u/course'
import { collectVideoMoments, lessonFileOf } from '../content/videoMoments'
import { generateWith } from '../engine/generate'
import { SHOWN_NAMES, mathTextToPlain, texToPlain } from './mathPlain'

const TEX = /[$\\{}]|\^\{|_\{/
/** A fraction run straight into a factor: "1/3h", "3/2√x", "1/2x³" */
const FRACTION_INTO_FACTOR = /\d\/\d+[\p{L}√(]/u
const count = (text: string, part: string) => text.split(part).length - 1

/** A left side with a prime or a bracket: "g(x)", "f′(x)", "y′", "P′(x)". */
const LEFT_SIDE = /^\p{L}(?:′+(?:\([^()]*\))?|\([^()]*\))$/u
/** A token two formulas may meet at without running together: a sign, or a word ("and", "with", "km"). */
const JOIN = /^(?:[-+−±∓·×÷=≈≠<>≤≥→⇒⇔]|[A-Za-z]{2,})$/
/**
 * Two equations run together on one line: "f′(x) = 2 g′(x) = 2x", "f(x) = x⁻⁴ g(x) = 5x - 2", where
 * a second left side ("g(x) =") follows the first equation's last term with no sign, word or mark between.
 */
function runsTogether(plain: string): boolean {
  return plain.split(/[;:,]/).some((run) => {
    const t = run.trim().split(/\s+/)
    const first = t.indexOf('=')
    return first !== -1 && t.some((tok, k) => tok === '=' && k - 2 > first && LEFT_SIDE.test(t[k - 1]) && !JOIN.test(t[k - 2]))
  })
}

describe('texToPlain', () => {
  it('writes primes, powers and indices the way the notes write plain maths', () => {
    expect(texToPlain("h'(x)")).toBe('h′(x)')
    expect(texToPlain("y''(1)")).toBe('y″(1)')
    expect(texToPlain('x^{2} + h^{2}')).toBe('x² + h²')
    expect(texToPlain('(x+h)^{2}')).toBe('(x+h)²')
    expect(texToPlain('x^{-1}')).toBe('x⁻¹')
    expect(texToPlain('f^{(3)}(x)')).toBe('f⁽³⁾(x)')
    // TeX sets a power, an index or a prime on what is before it, spaces or not
    expect(texToPlain('x ^{2}')).toBe('x²')
    expect(texToPlain('a _{1}')).toBe('a₁')
    expect(texToPlain("f '(x)")).toBe('f′(x)')
    // a power with letters in it stays on the line, in brackets, as the lesson titles write it
    expect(texToPlain('y = e^{3x^{2}+7x}')).toBe('y = e^(3x²+7x)')
    expect(texToPlain('e^{x}')).toBe('e^x')
    expect(texToPlain('e^{-x}')).toBe('e^(-x)')
    // a ring raised is the degree sign; on the line it is composition
    expect(texToPlain('90^\\circ')).toBe('90°')
    expect(texToPlain('\\angle A = 30^{\\circ}')).toBe('∠A = 30°')
    expect(texToPlain('(f \\circ g)(x)')).toBe('(f ∘ g)(x)')
    expect(texToPlain('f\\circ g')).toBe('f ∘ g')
  })

  it('writes fractions, roots, signs and function names', () => {
    expect(texToPlain('\\frac{dy}{dx}')).toBe('dy/dx')
    expect(texToPlain('\\dfrac{x+1}{x-1}')).toBe('(x+1)/(x-1)')
    expect(texToPlain('\\sqrt{x}')).toBe('√x')
    expect(texToPlain('\\sqrt{2x+1}')).toBe('√(2x+1)')
    expect(texToPlain('\\sqrt[3]{x}')).toBe('³√x')
    expect(texToPlain("f'(g(x))\\cdot g'(x)")).toBe('f′(g(x)) · g′(x)')
    expect(texToPlain('\\log_{4} 5x')).toBe('log₄ 5x')
    expect(texToPlain('\\log_{3}\\left(5x^{2} - 2x\\right)')).toBe('log₃(5x² - 2x)')
    expect(texToPlain('x^{3}\\log_{5} x')).toBe('x³ log₅ x')
    expect(texToPlain('\\log_{7} e^{x^{5}}')).toBe('log₇ e^(x⁵)')
    expect(texToPlain('\\ln x')).toBe('ln x')
    expect(texToPlain('\\sin^{2} x')).toBe('sin² x')
    expect(texToPlain('2\\pi r')).toBe('2πr')
    // the space after a symbol's command ends the command, but a relation or a sign keeps its space (the balloon's surface area)
    expect(texToPlain('100\\pi = 4\\pi r^{2}')).toBe('100π = 4πr²')
    expect(texToPlain('\\theta = 30')).toBe('θ = 30')
    expect(texToPlain('\\pi + 1')).toBe('π + 1')
    expect(texToPlain('h \\to 0')).toBe('h → 0')
    expect(texToPlain('x \\le 3')).toBe('x ≤ 3')
    expect(texToPlain('\\left|x\\right|')).toBe('|x|')
    expect(texToPlain('v = 3\\text{ m/s}')).toBe('v = 3 m/s')
  })

  it('keeps what a fraction means: a part in brackets unless it is one thing, the whole fraction when a factor touches it', () => {
    // the power rule's callout at 8:19 tells these two apart, so the text must too
    expect(texToPlain('\\frac{3}{2\\sqrt{x}}')).toBe('3/(2√x)')
    expect(texToPlain('\\frac{3}{2}\\sqrt{x}')).toBe('(3/2)√x')
    expect(texToPlain('\\frac{1}{2x^{3}}')).toBe('1/(2x³)')
    expect(texToPlain('\\frac{1}{2}x^{3}')).toBe('(1/2)x³')
    expect(texToPlain('\\frac{1}{3}\\pi r^{2}h')).toBe('(1/3)πr²h')
    expect(texToPlain('r = \\frac{1}{3}h')).toBe('r = (1/3)h')
    expect(texToPlain('\\frac{1}{xe^{2x}}')).toBe('1/(xe^(2x))')
    expect(texToPlain('2a\\dfrac{da}{dt} + 2b\\dfrac{db}{dt}')).toBe('2a(da/dt) + 2b(db/dt)')
    expect(texToPlain('\\tfrac{1}{2}x^{-\\frac{1}{2}}')).toBe('(1/2)x^(-1/2)')
    expect(texToPlain('\\frac{1}{2}\\frac{3}{4}')).toBe('(1/2)(3/4)')
    expect(texToPlain('\\frac{1}{2}^{2}')).toBe('(1/2)²')
    // any raised power, not only a digit: "1/x⁻¹" reads as 1/(x⁻¹)
    expect(texToPlain('\\frac{1}{x}^{-1}')).toBe('(1/x)⁻¹')
    expect(texToPlain('\\frac{1}{2}^{(3)}')).toBe('(1/2)⁽³⁾')
    expect(texToPlain('\\frac{1}{x} ^{-1}')).toBe('(1/x)⁻¹')
    expect(texToPlain('\\ln \\frac{x}{2}')).toBe('ln (x/2)')
    expect(texToPlain('\\frac{e^{x}}{2}')).toBe('(e^x)/2')
    // one thing over one thing needs no brackets: a number, a letter, a root, a bracket, a differential, each with a power or not
    expect(texToPlain('\\frac{d^{2}y}{dx^{2}}')).toBe('d²y/dx²')
    expect(texToPlain('\\frac{6}{x^{2}} - \\frac{4}{x^{3}}')).toBe('6/x² - 4/x³')
    expect(texToPlain('\\frac{2}{\\sqrt{x}}')).toBe('2/√x')
    expect(texToPlain('\\frac{9}{\\sqrt[3]{x^{2}}}')).toBe('9/³√(x²)')
    expect(texToPlain('\\dfrac{1}{(5x - 2)^{4}}')).toBe('1/(5x - 2)⁴')
    expect(texToPlain('\\frac{1}{e^{x}}')).toBe('1/e^x')
    expect(texToPlain('\\frac{d(r^{2})}{dt}')).toBe('d(r²)/dt')
    // a product over something can only mean one thing
    expect(texToPlain('\\frac{2h}{k}')).toBe('2h/k')
    expect(texToPlain('\\frac{\\frac{1}{2}}{3}')).toBe('(1/2)/3')
    expect(texToPlain('\\frac{1}{\\frac{2}{3}}')).toBe('1/(2/3)')
  })

  it('puts a power on a root on all of the root, as KaTeX draws it', () => {
    // "√x³" reads as √(x³)
    expect(texToPlain('\\sqrt{x}^{3}')).toBe('(√x)³')
    expect(texToPlain('\\sqrt{x} ^{3}')).toBe('(√x)³')
    expect(texToPlain('\\sqrt{2x+1}^{2}')).toBe('(√(2x+1))²')
    expect(texToPlain('\\sqrt[3]{x}^{2}')).toBe('(³√x)²')
    expect(texToPlain('\\frac{1}{\\sqrt{x}^{3}}')).toBe('1/(√x)³')
    // a prime too: "√x′" reads as √(x′)
    expect(texToPlain("\\sqrt{x}'")).toBe('(√x)′')
    expect(texToPlain('\\sqrt{x}^{\\prime}')).toBe('(√x)′')
    // a power inside the root, or no power, stays as it was
    expect(texToPlain('\\sqrt{x^{3}}')).toBe('√(x³)')
    expect(texToPlain('3\\sqrt{x} + 2')).toBe('3√x + 2')
  })

  it('keeps two formulas KaTeX sets apart apart, never run together as a product', () => {
    // the chain rule's and the quotient rule's key steps
    expect(texToPlain('f(x) = x^{-4} \\qquad g(x) = 5x - 2')).toBe('f(x) = x⁻⁴; g(x) = 5x - 2')
    expect(texToPlain("f'(x) = 2 \\qquad g'(x) = 2x")).toBe('f′(x) = 2; g′(x) = 2x')
    expect(texToPlain('\\begin{gathered} a = 1 \\\\ b = 2 \\end{gathered}')).toBe('a = 1; b = 2')
    // \quad spaces the parts of one formula
    expect(texToPlain('a^{2} + b^{2} = c^{2} \\quad (1)')).toBe('a² + b² = c² (1)')
    expect(texToPlain("f' = 1,\\quad g = e^{2x}")).toBe('f′ = 1, g = e^(2x)')
    // a line that carries the one before on, or nothing on one side, needs no mark
    expect(texToPlain('\\begin{aligned} f(x) &= 3x^{2} \\\\ &= 6x \\end{aligned}')).toBe('f(x) = 3x² = 6x')
    expect(texToPlain('\\begin{aligned} f(x+h) &= 3x^{2} \\\\ &+ 6xh \\end{aligned}')).toBe('f(x+h) = 3x² + 6xh')
    expect(texToPlain('\\qquad x = 1 \\qquad')).toBe('x = 1')
    // a sign on its term starts a new formula: "-2 -3x" reads as one subtraction
    expect(texToPlain('y = -2 \\qquad -3x = 6')).toBe('y = -2; -3x = 6')
    expect(texToPlain('\\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}')).toContain('0; -x')
    // a word between them joins them
    expect(texToPlain('x = 1 \\qquad \\text{and} \\qquad y = 2')).toBe('x = 1 and y = 2')
  })

  it('writes the signs and marks of sets and vectors, and never runs a command it does not know into the maths', () => {
    expect(texToPlain('x \\in \\mathbb{R}')).toBe('x ∈ ℝ')
    expect(texToPlain('A \\cup B \\cap C')).toBe('A ∪ B ∩ C')
    expect(texToPlain('x \\notin S, y \\sim z')).toBe('x ∉ S, y ∼ z')
    expect(texToPlain('\\vec{v}')).toBe('v\u20d7')
    expect(texToPlain('\\overline{AB}')).toBe('A\u0305B\u0305')
    expect(texToPlain('\\hat{i}')).toBe('i\u0302')
    expect(texToPlain('\\triangle ABC')).toBe('△ABC')
    expect(texToPlain('a\\foo b')).toBe('a foo b')
    expect(texToPlain('2\\weird{x}')).toBe('2 weird x')
    for (const name of ['frac', 'dfrac', 'sqrt', 'left', 'right', 'cdot', 'mathbb', 'vec', 'begin', 'end', 'text', 'quad', 'therefore', 'triangle', 'overline', 'operatorname', 'color']) {
      expect(texToPlain(`a\\${name}{b}{c}`), name).not.toContain(name)
    }
  })
})

describe('mathTextToPlain', () => {
  it('reads a mistake label as plain maths, not in words', () => {
    expect(mathTextToPlain("Wrote $h(x)$ instead of $h'(x)$")).toBe('Wrote h(x) instead of h′(x)')
    expect(mathTextToPlain('Wrote $(x+h)^{2}$ as $x^{2} + h^{2}$')).toBe('Wrote (x+h)² as x² + h²')
    expect(mathTextToPlain('Cancelled every $h$ instead of dividing out one')).toBe('Cancelled every h instead of dividing out one')
  })

  it('reads the notes prompts the re-timing rows showed as LaTeX', () => {
    const rows = [
      ["Example 3: y = e^(3x² + 7x): Find $y'$ for $y = e^{3x^{2}+7x}$ using Leibniz notation.", "Example 3: y = e^(3x² + 7x): Find y′ for y = e^(3x²+7x) using Leibniz notation."],
      ["Find $y'$ for $y = e^{x^{2}}$ using $f'(g(x))\\cdot g'(x)$.", 'Find y′ for y = e^(x²) using f′(g(x)) · g′(x).'],
      ["Find $y'$ for $y = \\log_{4} 5x$.", 'Find y′ for y = log₄ 5x.'],
      ['Find $\\frac{dy}{dx}$ for $y = \\log_{3}\\left(5x^{2} - 2x\\right)$ using Leibniz notation.', 'Find dy/dx for y = log₃(5x² - 2x) using Leibniz notation.'],
      // the power rule's callout at 8:19
      [
        'Read this as $\\frac{3}{2\\sqrt{x}}$: all of $2\\sqrt{x}$ is in the denominator (it is not $\\frac{3}{2}\\sqrt{x}$).',
        'Read this as 3/(2√x): all of 2√x is in the denominator (it is not (3/2)√x).',
      ],
    ]
    for (const [source, plain] of rows) {
      expect(mathTextToPlain(source)).toBe(plain)
      expect(mathTextToPlain(source)).not.toMatch(TEX)
    }
  })

  it('keeps lines and formulas the markdown sets apart apart, unless the text already parts them', () => {
    const rows = [
      // the product rule's key steps: \qquad and a line break
      ["$f(x) = x^{\\frac{1}{2}} + 2 \\qquad f'(x) = \\tfrac{1}{2}x^{-\\frac{1}{2}}$\n$g'(x) = 3x^{2} - 1$", 'f(x) = x^(1/2) + 2; f′(x) = (1/2)x^(-1/2); g′(x) = 3x² - 1'],
      ["Product rule: $(f\\cdot g)' = f'g + fg'$\n$P'(x) = f'(x)\\,g(x) + f(x)\\,g'(x)$", 'Product rule: (f · g)′ = f′g + fg′; P′(x) = f′(x) g(x) + f(x) g′(x)'],
      // a \qquad at the start of a piece of maths still parts it from the text before
      ['$f(x) = x^{5}$ (outside) $\\qquad g(x) = 2x^{2} - 3x$ (inside)', 'f(x) = x⁵ (outside); g(x) = 2x² - 3x (inside)'],
      // the distances of the two cars in related rates: a unit ends the first line, a letter starts the next
      ['$a = 20\\text{ km/h} \\times 2\\text{ h} = 40$ km\n$b = 30\\text{ km/h} \\times 1\\text{ h} = 30$ km', 'a = 20 km/h × 2 h = 40 km; b = 30 km/h × 1 h = 30 km'],
      // a sign on its term starts a new formula, as "1 -3" reads as one subtraction
      ['$f(x) = 1$\n$-3 = g(x)$', 'f(x) = 1; -3 = g(x)'],
      ['$$a = 1$$ $$b = 2$$', 'a = 1; b = 2'],
      ['$$a = 1$$ $b = 2$', 'a = 1; b = 2'],
      // display maths in a sentence reads on with its words
      ['Then $$x = 1$$ so done', 'Then x = 1 so done'],
      ['Solve $$x^{2} = 4$$ by hand', 'Solve x² = 4 by hand'],
      ['$x = 1$\nthen $y = 2$', 'x = 1 then y = 2'],
      // a capital starts a new sentence, even on a joining word
      ["For $e^{x}$: $y' = e^{x}$\nFor $a^{x}$: $y' = a^{x}$ multiplied by the factor $\\ln a$", 'For e^x: y′ = e^x; For a^x: y′ = a^x multiplied by the factor ln a'],
      // a colon or a comma already parts them; a line that opens with = carries the one before on
      ['Both groups stay on the left for now:\n$2xy + y^{2} = 0$', 'Both groups stay on the left for now: 2xy + y² = 0'],
      ['$f(x+h) = 3(x + h)^{2}$\n$= 3x^{2} + 6xh + 3h^{2}$', 'f(x+h) = 3(x + h)² = 3x² + 6xh + 3h²'],
      ["$f'(x) = 3x^{3-1}$\n\n$= 3x^{2}$", 'f′(x) = 3x³⁻¹ = 3x²'],
      // a bracket of words is an aside to the line before
      ['$g(x) = 8x$\n(he reads $e^{8x}$ as "e x to the 8")', 'g(x) = 8x (he reads e^(8x) as "e x to the 8")'],
      ['$V = 5t$\n(a volume per minute)', 'V = 5t (a volume per minute)'],
      ['$x = 1$\n(I think)', 'x = 1 (I think)'],
      // a bracket of maths is not an aside
      ['$a = 1$\n$(a + b)^{2} = 4$', 'a = 1; (a + b)² = 4'],
      ['**Key step:**\n$\\qquad x = 1$', 'Key step: x = 1'],
    ]
    for (const [source, plain] of rows) expect(mathTextToPlain(source), source).toBe(plain)
  })

  it('closes maths a label was cut short inside, rather than show a dollar sign and LaTeX', () => {
    expect(mathTextToPlain('Find $y = e^{3x^{2}+7…')).toBe('Find y = e^(3x²+7)…')
    expect(mathTextToPlain('Find $\\frac{dy}{dx}$ for $y = \\log_{3}\\left(5x^{2} -… (not in the video now)')).toBe(
      'Find dy/dx for y = log₃(5x² -… (not in the video now)',
    )
    for (const cut of ['Find $y = e^{3x^{2}+7…', 'Take $\\sqrt{x…']) expect(mathTextToPlain(cut)).not.toMatch(TEX)
  })

  it('leaves plain text as it is, and keeps a dollar sign the markdown shows as text', () => {
    expect(mathTextToPlain('Example 3: e^(3x² + 7x) in Leibniz notation')).toBe('Example 3: e^(3x² + 7x) in Leibniz notation')
    expect(mathTextToPlain('**Key step:** costs \\$5')).toBe('Key step: costs $5')
    // a lone $ in a label that was never cut short is the markdown's literal dollar sign, not maths
    expect(mathTextToPlain('costs $5 a unit')).toBe('costs $5 a unit')
    expect(mathTextToPlain('Wrote $x^{2}$ for $5')).toBe('Wrote x² for $5')
  })
})

describe("the course's own labels", () => {
  /**
   * Every piece of the course's markdown the admin area shows as plain text: the notes' examples,
   * the Rewatch links, the callouts and the clock-time texts of every lesson with a video, and the
   * mistakes the generators name.
   */
  const sources = (() => {
    const out = new Set<string>()
    for (const unit of mcv4u.units) {
      for (const lesson of unit.lessons) {
        const file = lessonFileOf(lesson.id)
        if (!lesson.video || !file) continue
        const moments = collectVideoMoments(file)
        for (const n of moments.notes) out.add(`${n.title}: ${n.prompt}`)
        for (const r of moments.rewatch) for (const label of r.labels) out.add(label)
        for (const c of [...moments.callouts, ...(lesson.video.callouts ?? [])]) out.add(c.text)
        for (const c of moments.clockTimes) out.add(c.text)
      }
    }
    for (const id of Object.keys(skills)) {
      for (const difficulty of [1, 2, 3] as const) {
        for (const seed of [1, 2, 3]) {
          for (const part of generateWith(id, seed, { difficulty }).parts) for (const m of part.misconceptions ?? []) out.add(m.label)
        }
      }
    }
    return [...out]
  })()

  it('are many: every lesson with a video, and the generators', () => {
    expect(sources.length).toBeGreaterThan(300)
  })

  it('keep no LaTeX and no command name in their plain text', () => {
    for (const source of sources) {
      const plain = mathTextToPlain(source)
      expect(plain, source).not.toMatch(TEX)
      // a command's name shown (as "inmathbbR" or "begingathered"): more of it than the source has
      // outside its commands. Function names are meant to show ("ln x").
      const outside = source.replace(/\\[a-zA-Z]+/g, ' ')
      for (const [, name] of source.matchAll(/\\([a-zA-Z]+)/g)) {
        if (!SHOWN_NAMES.has(name)) expect(count(plain, name), `${name} in "${plain}"`).toBeLessThanOrEqual(count(outside, name))
      }
    }
  })

  it('write no fraction run straight into a factor', () => {
    for (const source of sources) expect(mathTextToPlain(source), source).not.toMatch(FRACTION_INTO_FACTOR)
  })

  it('run no two formulas together, as KaTeX keeps them apart (\\qquad, a line break)', () => {
    // the joined forms the re-timing rows used to show
    for (const joined of ['f(x) = x⁻⁴ g(x) = 5x - 2', 'f′(x) = 2 g′(x) = 2x', 'Product rule: (f · g)′ = f′g + fg′ P′(x) = …', 'g′(x) = 4x - 3 y′ = 5(2x² - 3x)⁴']) {
      expect(runsTogether(joined), joined).toBe(true)
    }
    // one equation carried on, or a word between the two, is not two run together
    for (const one of ['f(x+h) = 3(x + h)² - 5(x + h) = 3x² + 6xh', 'with f(x) = e^x and g(x) = 8x', 'a = 20 km/h × 2 h = 40 km']) {
      expect(runsTogether(one), one).toBe(false)
    }
    const apart = sources.filter((s) => /\\qquad|\\\\|\n/.test(s))
    expect(apart.length).toBeGreaterThan(20)
    for (const source of sources) expect(runsTogether(mathTextToPlain(source)), `${source} => ${mathTextToPlain(source)}`).toBe(false)
  })
})
