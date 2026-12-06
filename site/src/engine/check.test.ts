import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { answerToLatex, checkPart, checkProblem, genericHint, markdownToLatex, numbersMatch, responseToLatex, samplePoints, specToLatex, textLatex } from './check'
import type { AnswerSpec, GenericMistake, Misconception, Problem, ProblemPart, StudentResponse } from './types'

const part = (answer: AnswerSpec, misconceptions: Misconception[] = []): ProblemPart => ({
  id: 'p',
  prompt: 'Answer.',
  answer,
  misconceptions,
  steps: [{ text: 'Do it.' }],
})

const numeric = (latex: string): StudentResponse => ({ kind: 'numeric', latex })
const expr = (latex: string): StudentResponse => ({ kind: 'expression', latex })
const set = (latex: string): StudentResponse => ({ kind: 'set', latex })
const tuple = (...latex: string[]): StudentResponse => ({ kind: 'tuple', latex })

const threeQuarters = part({ kind: 'numeric', value: 0.75, latex: '\\frac{3}{4}' })

describe('numeric answers', () => {
  it.each(['0.75', '\\frac{3}{4}', '3/4', '\\dfrac{6}{8}', '0,75', 'x = 0.75', '.75', '75\\%', '\\frac{3}{4}\\,\\text{m}'])('accepts %s', (latex) => {
    expect(checkPart(threeQuarters, numeric(latex))).toEqual({ partId: 'p', correct: true })
  })

  it.each([
    ['0.7', 'rounding'],
    ['0.751', 'rounding'],
    ['-0.75', 'sign'],
    ['-\\frac{3}{4}', 'sign'],
    ['1.5', 'factor'],
    ['7.5', 'factor'],
    ['0.375', 'factor'],
    ['5', undefined],
  ] as const)('rejects %s (generic %s)', (latex, generic) => {
    const r = checkPart(threeQuarters, numeric(latex))
    expect(r.correct).toBe(false)
    expect(r.generic).toBe(generic)
  })

  it('reports blank and unparseable input without throwing', () => {
    expect(checkPart(threeQuarters, null)).toEqual({ partId: 'p', correct: false, generic: 'blank' })
    expect(checkPart(threeQuarters, numeric(''))).toMatchObject({ generic: 'blank' })
    expect(checkPart(threeQuarters, numeric('\\placeholder{}'))).toMatchObject({ generic: 'blank' })
    for (const junk of ['\\frac{', 'abc', '3x', '))', '\\int x', '2,500', '\u0000', '\\', '{}{}']) {
      const r = checkPart(threeQuarters, numeric(junk))
      expect(r.correct, junk).toBe(false)
      expect(r.generic, junk).toBe('unparseable')
    }
  })

  it('respects an explicit tolerance', () => {
    const p = part({ kind: 'numeric', value: Math.SQRT2, latex: '\\sqrt{2}', tolerance: 0.01 })
    expect(checkPart(p, numeric('1.41')).correct).toBe(true)
    expect(checkPart(p, numeric('\\sqrt{2}')).correct).toBe(true)
    expect(checkPart(p, numeric('1.4')).correct).toBe(false)
    expect(checkPart(p, numeric('1.4')).generic).toBe('rounding')
  })

  it('matches misconceptions before generic patterns', () => {
    const m: Misconception = { id: 'used-f-of-a', label: 'Gave f(a)', explanation: '...', wrongAnswer: { kind: 'numeric', value: -0.75, latex: '-\\frac{3}{4}' } }
    const p = part({ kind: 'numeric', value: 0.75, latex: '\\frac{3}{4}' }, [m])
    const r = checkPart(p, numeric('-0.75'))
    expect(r.correct).toBe(false)
    expect(r.misconception?.id).toBe('used-f-of-a')
    expect(r.generic).toBeUndefined()
  })

  it('numbersMatch uses absolute or relative tolerance', () => {
    expect(numbersMatch(1e12, 1e12 + 1)).toBe(true)
    expect(numbersMatch(0, 1e-7)).toBe(true)
    expect(numbersMatch(0, 1e-5)).toBe(false)
    expect(numbersMatch(Number.NaN, Number.NaN)).toBe(false)
  })
})

describe('expression answers', () => {
  const derivative = part(
    { kind: 'expression', latex: '6x^{2} - 4x + 1', vars: ['x'], prefixLatex: "f'(x) =" },
    [
      { id: 'kept-exponent', label: 'Kept exponent', explanation: '...', wrongAnswer: { kind: 'expression', latex: '6x^{3} - 4x^{2} + x', vars: ['x'] } },
      { id: 'constant-not-zero', label: 'Kept constant', explanation: '...', wrongAnswer: { kind: 'expression', latex: '6x^{2} - 4x + 1 + 7', vars: ['x'] } },
    ],
  )

  it.each([
    '6x^{2} - 4x + 1',
    '6x^2-4x+1',
    '1 - 4x + 6x^{2}',
    '2x(3x-2)+1',
    "f'(x) = 6x^2 - 4x + 1",
    "f^{\\prime}\\left(x\\right)=6x^{2}-4x+1",
    'y=6x^2-4x+1',
    '\\frac{dy}{dx}=6x^{2}-4x+1',
    '6\\cdot x^{2}-4\\times x+1',
    '\\frac{12x^{2}-8x+2}{2}',
    '6x\\cdot x-4x+1',
  ])('accepts the equivalent form %s', (latex) => {
    expect(checkPart(derivative, expr(latex))).toEqual({ partId: 'p', correct: true })
  })

  it('identifies misconceptions', () => {
    expect(checkPart(derivative, expr('6x^3-4x^2+x')).misconception?.id).toBe('kept-exponent')
    expect(checkPart(derivative, expr('6x^{2}-4x+8')).misconception?.id).toBe('constant-not-zero')
  })

  it.each([
    ['-6x^{2}+4x-1', 'sign'],
    ['12x^{2}-8x+2', 'factor'],
    ['3x^{2}-2x+\\frac{1}{2}', 'factor'],
    ['6x^{2}-4x+1.001', 'rounding'],
    ['6x^{2}-4x', undefined],
  ] as const)('detects generic mistake in %s → %s', (latex, generic) => {
    const r = checkPart(derivative, expr(latex))
    expect(r.correct).toBe(false)
    expect(r.misconception).toBeUndefined()
    expect(r.generic).toBe(generic)
  })

  it('accepts negative exponents vs fractions and roots vs powers', () => {
    const p = part({ kind: 'expression', latex: '-2x^{-3} + \\frac{1}{2}x^{-\\frac{1}{2}}', vars: ['x'], sampleRange: [0.5, 4] })
    for (const latex of ['-\\frac{2}{x^{3}}+\\frac{1}{2\\sqrt{x}}', '-2x^{-3}+0.5x^{-0.5}', '\\frac{1}{2\\sqrt{x}}-\\frac{2}{x^3}', '-2/x^3 + 1/(2sqrt(x))']) {
      expect(checkPart(p, expr(latex)).correct, latex).toBe(true)
    }
    expect(checkPart(p, expr('-2x^{-3}+\\frac{1}{2}x^{\\frac{1}{2}}')).correct).toBe(false)
  })

  it('uses sampleRange for sqrt and ln answers', () => {
    const p = part({ kind: 'expression', latex: '\\frac{1}{x} + \\frac{1}{2\\sqrt{x}}', vars: ['x'], sampleRange: [0.5, 4] })
    expect(checkPart(p, expr('x^{-1}+\\frac{1}{2}x^{-1/2}')).correct).toBe(true)
    // ln|x| agrees with ln x on the sample range, as intended for x > 0 questions
    const q = part({ kind: 'expression', latex: '\\ln x', vars: ['x'], sampleRange: [0.5, 4] })
    expect(checkPart(q, expr('\\ln|x|')).correct).toBe(true)
    expect(checkPart(q, expr('\\log x')).correct).toBe(false)
    // all sample points are inside the range
    for (const pt of samplePoints({ kind: 'expression', latex: 'x', vars: ['x'], sampleRange: [0.5, 4] })) {
      expect(pt.x).toBeGreaterThan(0.5)
      expect(pt.x).toBeLessThan(4)
    }
  })

  it('treats implicit multiplication sensibly', () => {
    const p = part({ kind: 'expression', latex: 'x\\sin x + 2x', vars: ['x'] })
    expect(checkPart(p, expr('x\\sin x+2x')).correct).toBe(true)
    expect(checkPart(p, expr('x(\\sin x + 2)')).correct).toBe(true)
    expect(checkPart(p, expr('x\\sin(x)+2\\cdot x')).correct).toBe(true)
  })

  it('accepts a tangent line in point-slope form', () => {
    const p = part({ kind: 'expression', latex: '5x - 7', vars: ['x'], prefixLatex: 'y =' })
    expect(checkPart(p, expr('y - 3 = 5(x - 2)')).correct).toBe(true)
    expect(checkPart(p, expr('y=5(x-2)+3')).correct).toBe(true)
    expect(checkPart(p, expr('y - 3 = 5(x + 2)')).correct).toBe(false)
  })

  it('rejects answers that make the engine do the calculus', () => {
    const p = part({ kind: 'expression', latex: '3x^{2}', vars: ['x'] })
    expect(checkPart(p, expr('\\frac{d}{dx}x^{3}'))).toMatchObject({ correct: false, generic: 'unparseable' })
  })

  it('rejects other variables and garbage without throwing', () => {
    for (const junk of ['3t^2', 'g(x)', '\\frac{', '', '   ', '+', '\\sqrt{}', '\\text{hello}']) {
      const r = checkPart(derivative, expr(junk))
      expect(r.correct, junk).toBe(false)
      expect(['blank', 'unparseable'], junk).toContain(r.generic)
    }
  })

  it('is deterministic and fast', () => {
    const a = checkPart(derivative, expr('6x^{2}-4x+1.001'))
    const b = checkPart(derivative, expr('6x^{2}-4x+1.001'))
    expect(a).toEqual(b)
    const start = performance.now()
    for (let i = 1; i <= 20; i++) checkPart(derivative, expr(`${i}x^{2}-4x+${i}`))
    expect((performance.now() - start) / 20).toBeLessThan(30)
  })
})

describe('choice answers', () => {
  const choice = part(
    {
      kind: 'choice',
      choices: [
        { id: 'a', label: '$6x$', correct: true },
        { id: 'b', label: '$3x$', correct: false, misconceptionId: 'm' },
        { id: 'c', label: 'None of these', correct: false },
      ],
    },
    [{ id: 'm', label: 'Halved', explanation: '...' }],
  )

  it('marks choices', () => {
    expect(checkPart(choice, { kind: 'choice', choiceId: 'a' })).toEqual({ partId: 'p', correct: true })
    expect(checkPart(choice, { kind: 'choice', choiceId: 'b' }).misconception?.id).toBe('m')
    expect(checkPart(choice, { kind: 'choice', choiceId: 'c' })).toEqual({ partId: 'p', correct: false })
    expect(checkPart(choice, { kind: 'choice', choiceId: 'zzz' }).generic).toBe('unparseable')
    expect(checkPart(choice, { kind: 'choice', choiceId: '' }).generic).toBe('blank')
    expect(checkPart(choice, numeric('6x')).generic).toBe('unparseable')
  })

  it('renders labels as LaTeX', () => {
    expect(answerToLatex(choice)).toBe('6x')
    expect(responseToLatex(choice, { kind: 'choice', choiceId: 'c' })).toBe('\\text{None of these}')
    expect(markdownToLatex('$a$ and **$b$**')).toBe('a \\text{ and } b')
  })
})

describe('set answers', () => {
  const roots = part({ kind: 'set', values: [2, -3], latex: ['2', '-3'], prefixLatex: 'x =' }, [
    { id: 'sign-flip', label: 'Flipped signs', explanation: '...', wrongAnswer: { kind: 'set', values: [-2, 3], latex: ['-2', '3'] } },
  ])

  it.each(['2, -3', '-3, 2', 'x = 2, x = -3', 'x=-3;x=2', '\\{2, -3\\}', '2 \\text{ or } -3', '2, -3, 2'])('accepts %s', (latex) => {
    expect(checkPart(roots, set(latex)).correct).toBe(true)
  })

  it('detects partial sets, misconceptions and blanks', () => {
    expect(checkPart(roots, set('2')).generic).toBe('partial-set')
    expect(checkPart(roots, set('2, -3, 5')).generic).toBe('partial-set')
    expect(checkPart(roots, set('2, 3')).generic).toBe('partial-set')
    expect(checkPart(roots, set('-2, 3')).misconception?.id).toBe('sign-flip')
    expect(checkPart(roots, set('7, 8')).generic).toBeUndefined()
    expect(checkPart(roots, set('')).generic).toBe('blank')
    expect(checkPart(roots, set('2, x')).generic).toBe('unparseable')
  })

  it('handles \\pm', () => {
    const p = part({ kind: 'set', values: [Math.SQRT2, -Math.SQRT2], latex: ['\\sqrt{2}', '-\\sqrt{2}'] })
    expect(checkPart(p, set('x = \\pm\\sqrt{2}')).correct).toBe(true)
    expect(checkPart(p, set('-1.4142, 1.4142')).generic).toBe('rounding')
  })
})

describe('tuple answers', () => {
  const vec = part({ kind: 'tuple', values: [2, -1, 3], latex: ['2', '-1', '3'], style: 'vector' })
  const pt = part({ kind: 'tuple', values: [2, 5], latex: ['2', '5'], style: 'point', labels: ['x', 'y'] })

  it('accepts slot-by-slot and one-box entry', () => {
    expect(checkPart(vec, tuple('2', '-1', '3')).correct).toBe(true)
    expect(checkPart(vec, tuple('\\frac{4}{2}', '-1', '3.0')).correct).toBe(true)
    expect(checkPart(vec, tuple('[2, -1, 3]')).correct).toBe(true)
    expect(checkPart(pt, tuple('(2, 5)')).correct).toBe(true)
    expect(checkPart(pt, tuple('P(2,5)')).correct).toBe(true)
  })

  it.each<[string[], GenericMistake | undefined]>([
    [['-1', '2', '3'], 'wrong-order'],
    [['-2', '1', '-3'], 'sign'],
    [['4', '-2', '6'], 'factor'],
    [['2.01', '-1', '3'], 'rounding'],
    [['2', '-1', '4'], undefined],
  ])('detects %j → %s', (slots, generic) => {
    const r = checkPart(vec, tuple(...slots))
    expect(r.correct).toBe(false)
    expect(r.generic).toBe(generic)
  })

  it('handles blanks and garbage', () => {
    expect(checkPart(vec, tuple('', '', '')).generic).toBe('blank')
    expect(checkPart(vec, tuple('2', '', '3')).generic).toBe('blank')
    expect(checkPart(vec, tuple('2', 'x', '3')).generic).toBe('unparseable')
    expect(checkPart(vec, { kind: 'tuple', latex: [] }).generic).toBe('blank')
  })
})

describe('checkProblem', () => {
  const problem: Problem = {
    skillId: 's',
    seed: 1,
    difficulty: 1,
    stem: 'Stem',
    parts: [
      { ...threeQuarters, id: 'a' },
      { ...part({ kind: 'expression', latex: '2x', vars: ['x'] }), id: 'b' },
    ],
    estSeconds: 60,
  }

  it('is correct only when every part is', () => {
    expect(checkProblem(problem, { a: numeric('3/4'), b: expr('2x') }).correct).toBe(true)
    const r = checkProblem(problem, { a: numeric('3/4') })
    expect(r.correct).toBe(false)
    expect(r.parts.map((p) => [p.partId, p.correct, p.generic])).toEqual([
      ['a', true, undefined],
      ['b', false, 'blank'],
    ])
  })
})

describe('LaTeX for display', () => {
  const render = (latex: string) => katex.renderToString(latex, { throwOnError: true })

  it('answerToLatex includes prefixes, units and brackets', () => {
    expect(answerToLatex(part({ kind: 'expression', latex: '6x^{2}', vars: ['x'], prefixLatex: "f'(x) =" }))).toBe("f'(x) = 6x^{2}")
    expect(answerToLatex(part({ kind: 'numeric', value: 5, latex: '5', unit: 'm/s' }))).toBe('5\\ \\text{m/s}')
    expect(answerToLatex(part({ kind: 'tuple', values: [2, -1, 3], latex: ['2', '-1', '3'], style: 'vector' }))).toBe('\\left[2, -1, 3\\right]')
    expect(answerToLatex(part({ kind: 'tuple', values: [1, 2], latex: ['1', '2'], style: 'point' }))).toBe('\\left(1, 2\\right)')
    expect(answerToLatex(part({ kind: 'set', values: [1, 2], latex: ['1', '2'], prefixLatex: 'x =' }))).toBe('x = 1, 2')
  })

  it('responseToLatex shows what the student typed, safely', () => {
    const p = part({ kind: 'expression', latex: '6x^{2}', vars: ['x'], prefixLatex: "f'(x) =" })
    expect(responseToLatex(p, null)).toBe('')
    expect(responseToLatex(p, expr('6x^{3}'))).toBe("f'(x) = 6x^{3}")
    expect(responseToLatex(p, expr('y=6x^3'))).toBe('y=6x^3')
    const garbage = responseToLatex(p, expr('\\frac{6x^{'))
    expect(() => render(garbage)).not.toThrow()
    expect(responseToLatex(threeQuarters, numeric('0.7'))).toBe('0.7')
    expect(responseToLatex(part({ kind: 'tuple', values: [1, 2], latex: ['1', '2'], style: 'point' }), tuple('1', ''))).toBe('\\left(1, ?\\right)')
  })

  it('textLatex escapes specials', () => {
    const t = textLatex('a & b_{c} $ 100% ~ ^ \\ #')
    expect(() => render(t)).not.toThrow()
  })

  it('specToLatex renders for every kind', () => {
    const specs: AnswerSpec[] = [
      { kind: 'numeric', value: 1, latex: '1', unit: 'cm^2' },
      { kind: 'expression', latex: '2x', vars: ['x'], prefixLatex: 'y =' },
      { kind: 'tuple', values: [1, 2], latex: ['1', '2'], style: 'point' },
      { kind: 'set', values: [1], latex: ['1'] },
      { kind: 'choice', choices: [{ id: 'a', label: '$x$ & more', correct: true }] },
    ]
    for (const s of specs) expect(() => render(specToLatex(s))).not.toThrow()
  })

  it('genericHint has copy for every generic mistake', () => {
    const all: GenericMistake[] = ['sign', 'factor', 'rounding', 'unsimplified', 'unparseable', 'blank', 'partial-set', 'wrong-order']
    for (const g of all) expect(genericHint(g).length).toBeGreaterThan(10)
  })
})

describe('a power the answer box ended after its first digit (powerReadings)', () => {
  // the box (MathLive, smartSuperscript) sends "3^2x" when a student types 3^2x meaning 3^(2x)
  const ax = part({ kind: 'expression', latex: '3^{2x}\\cdot 2\\ln(3)', vars: ['x'], prefixLatex: "y' =" }, [
    { id: 'no-ln', label: 'Left out ln 3', explanation: '...', wrongAnswer: { kind: 'expression', latex: '3^{2x}\\cdot 2', vars: ['x'] } },
  ])

  it('marks the right keys right, and says how it read them', () => {
    for (const typed of ['3^2x\\ln(3)\\cdot2', "y'=3^2x\\ln(3)\\cdot 2", '2\\ln(3)3^2x', '3^2x\\cdot2\\ln(3)']) {
      const r = checkPart(ax, expr(typed))
      expect(r.correct, typed).toBe(true)
      expect(r.readAs, typed).toMatch(/3\^\{2x/)
    }
    const e = part({ kind: 'expression', latex: '8e^{8x}', vars: ['x'] })
    expect(checkPart(e, expr('8e^8x'))).toEqual({ partId: 'p', correct: true, readAs: '8e^{8x}' })
    const poly = part({ kind: 'expression', latex: 'e^{3x^{2}+7x}(6x+7)', vars: ['x'] })
    expect(checkPart(poly, expr('e^3x^2+7x(6x+7)')).correct).toBe(true)
  })

  it('leaves an answer that is right as typed exactly as before', () => {
    expect(checkPart(ax, expr('3^{(2x)}\\ln(3)\\cdot2'))).toEqual({ partId: 'p', correct: true })
    expect(checkPart(part({ kind: 'expression', latex: 'x^{2}+1', vars: ['x'] }), expr('x^2+1'))).toEqual({ partId: 'p', correct: true })
  })

  it('matches a known mistake through the longer power', () => {
    const r = checkPart(ax, expr('3^2x\\cdot2'))
    expect(r.correct).toBe(false)
    expect(r.misconception?.id).toBe('no-ln')
    expect(r.readAs).toBe('3^{2x}\\cdot2')
  })

  it('never rereads powers of x or a polynomial, so x^2+1 is never x^3', () => {
    const cube = part({ kind: 'expression', latex: 'x^{3}', vars: ['x'] })
    expect(checkPart(cube, expr('x^2+1')).correct).toBe(false)
    const xy = part({ kind: 'expression', latex: 'x^{2y}', vars: ['x', 'y'] })
    expect(checkPart(xy, expr('x^2y')).correct).toBe(false)
  })

  it('gives a wrong answer with no better reading the usual feedback, without readAs', () => {
    const r = checkPart(ax, expr('9x\\ln(3)'))
    expect(r.correct).toBe(false)
    expect(r.readAs).toBeUndefined()
  })
})

describe("MathLive's unbraced one-digit scripts", () => {
  // MathLive writes a script of one character without braces: log base 5 of 4x arrives as "\log_54x"
  const logOf = (latex: string) => part({ kind: 'expression', latex, vars: ['x'], sampleRange: [0.5, 4] })

  it('reads an unbraced log base as one digit, as TeX does', () => {
    expect(checkPart(logOf('\\log_{5}\\left(4x\\right)'), expr('\\log_54x'))).toEqual({ partId: 'p', correct: true })
    expect(checkPart(logOf('\\log_{9}\\left(3x\\right)'), expr('\\log_93x'))).toEqual({ partId: 'p', correct: true })
    expect(checkPart(logOf('\\log_{2}x'), expr('\\log_2x'))).toEqual({ partId: 'p', correct: true })
    // the product rule answer with ln 5 in front, typed the way the box sends it
    expect(checkPart(logOf('\\ln 5\\cdot\\log_{5}\\left(4x\\right)'), expr('\\ln5\\cdot\\log_54x'))).toEqual({ partId: 'p', correct: true })
    // and it is not base 54
    expect(checkPart(logOf('\\log_{54}x'), expr('\\log_54x')).correct).toBe(false)
  })

  it('still reads a braced base, and a typed log_10 x, as base 10', () => {
    const ten = logOf('\\log x')
    expect(checkPart(ten, expr('\\log_{10}x')).correct).toBe(true)
    expect(checkPart(ten, expr('log_10 x')).correct).toBe(true)
    expect(checkPart(ten, expr('\\log_{10}(x)')).correct).toBe(true)
  })

  it('ends a one-digit power that runs into the next power: x^22^{x} is x² times 2ˣ', () => {
    const p = part({ kind: 'expression', latex: '3x^{2}\\cdot 2^{x}', vars: ['x'] })
    expect(checkPart(p, expr('3x^22^{x}'))).toEqual({ partId: 'p', correct: true })
    expect(checkPart(p, expr('3x^22^x'))).toEqual({ partId: 'p', correct: true })
    // a two-digit power with nothing after it is still read as one number
    expect(checkPart(part({ kind: 'expression', latex: 'x^{23}', vars: ['x'], sampleRange: [0.5, 1.5] }), expr('x^23')).correct).toBe(true)
  })
})

describe('a number after \\ln that runs into a bracket (lnReadings)', () => {
  // the worked solutions and the teacher write "3 ln 7 (7^(3x+2))" for (3 ln 7)(7^(3x+2))
  const rule = part({ kind: 'expression', latex: '3\\ln 7\\cdot 7^{3x + 2}', vars: ['x'], prefixLatex: "f'(x) =" }, [
    { id: 'forgot-inner', label: 'Forgot the inside', explanation: '...', wrongAnswer: { kind: 'expression', latex: '7^{3x + 2}\\ln 7', vars: ['x'], prefixLatex: "f'(x) =" } },
  ])

  it('accepts ln 7 written straight before a bracket, and says how it read it', () => {
    for (const typed of ['3\\ln 7\\left(7^{3x+2}\\right)', "f'(x)=3\\ln7\\left(7^{\\left(3x+2\\right)}\\right)", '3\\ln 7(7^{3x+2})']) {
      const r = checkPart(rule, expr(typed))
      expect(r.correct, typed).toBe(true)
      expect(r.lnReadAs, typed).toMatch(/\\ln\(7\)\(/)
      expect(r.readAs, typed).toBeUndefined()
    }
  })

  it('names a known mistake through that reading', () => {
    const r = checkPart(rule, expr('\\ln 7\\left(7^{3x+2}\\right)'))
    expect(r.correct).toBe(false)
    expect(r.misconception?.id).toBe('forgot-inner')
    expect(r.lnReadAs).toBe('\\ln(7)(7^{3x+2})')
  })

  it('never rereads an answer that is right as typed', () => {
    // here ln(7(x+1)) is the answer, so "\ln 7(x+1)" is right as the parser reads it
    const inside = part({ kind: 'expression', latex: '\\ln\\left(7x + 7\\right)', vars: ['x'], sampleRange: [0.5, 4] })
    expect(checkPart(inside, expr('\\ln 7(x+1)'))).toEqual({ partId: 'p', correct: true })
    expect(checkPart(rule, expr('3\\ln(7)\\left(7^{3x+2}\\right)'))).toEqual({ partId: 'p', correct: true })
  })

  it('gives a wrong answer with no better reading the usual feedback, without lnReadAs', () => {
    const r = checkPart(rule, expr('5\\ln 7(7^{3x+2})'))
    expect(r.correct).toBe(false)
    expect(r.misconception).toBeUndefined()
    expect(r.lnReadAs).toBeUndefined()
  })
})

describe('an answer shown in another form than it is checked in (displayLatex)', () => {
  // a tangent line asked for in standard form: checked against the slope form, shown as Ax + By + C = 0
  const line = part({ kind: 'expression', latex: '-6x + 15', vars: ['x'], displayLatex: '6x + y - 15 = 0' })

  it('shows the display form as the correct answer, with no prefix', () => {
    expect(answerToLatex(line)).toBe('6x + y - 15 = 0')
    expect(specToLatex(line.answer)).toBe('6x + y - 15 = 0')
  })

  it('accepts the display form, the slope form and any multiple of the standard form', () => {
    for (const typed of ['6x + y - 15 = 0', 'y = -6x + 15', '-6x + 15', '-12x - 2y + 30 = 0']) expect(checkPart(line, expr(typed)).correct, typed).toBe(true)
    expect(checkPart(line, expr('6x - y - 15 = 0')).correct).toBe(false)
  })
})
