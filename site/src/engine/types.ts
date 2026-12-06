/**
 * Problem-engine contracts. Everything here is plain, serializable data except
 * `Skill.generate`. Problems are regenerated deterministically from
 * (skillId, seed, difficulty, targetMisconception), so a stored attempt only
 * needs those four values plus a small snapshot for the mistakes log.
 *
 * Text fields ("markdown") support: $inline latex$, $$display latex$$, **bold**,
 * *italic*, and blank-line paragraphs. Nothing else.
 */

export type Difficulty = 1 | 2 | 3

export type AchievementCategory = 'KU' | 'APP' | 'TH' | 'COM'

/** Seeded PRNG handed to generators. Never use Math.random() inside a generator. */
export interface Rng {
  /** float in [0, 1) */
  next(): number
  /** integer in [min, max], inclusive */
  int(min: number, max: number): number
  /** integer in [min, max], inclusive, never 0 */
  nonZeroInt(min: number, max: number): number
  pick<T>(items: readonly T[]): T
  /** returns a new shuffled array */
  shuffle<T>(items: readonly T[]): T[]
  sign(): 1 | -1
  bool(pTrue?: number): boolean
}

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

/** A single number. The student may type 3/4, 0.75, -2, \frac{3}{4}, \sqrt{2}, etc. */
export interface NumericAnswer {
  kind: 'numeric'
  value: number
  /** absolute tolerance; default 1e-6 (use e.g. 0.01 when the prompt says "round to 2 decimals") */
  tolerance?: number
  /** exact form for display in solutions, e.g. "\\frac{3}{4}" */
  latex: string
  /** optional unit shown after the input box, e.g. "m/s" */
  unit?: string
}

/**
 * An algebraic expression in the listed variables (e.g. a derivative).
 * Checked by numeric equivalence at random sample points, so any equivalent
 * form is accepted (factored, expanded, negative exponents, ...).
 */
export interface ExpressionAnswer {
  kind: 'expression'
  /** canonical correct answer as LaTeX; must parse with the answer checker (src/engine/latex/parser.ts) */
  latex: string
  /** variables the expression may use, e.g. ["x"] */
  vars: string[]
  /** sample interval for numeric checking; default [-3, 3]. Use e.g. [0.5, 4] for ln x or sqrt x */
  sampleRange?: [number, number]
  /** text shown before the input box, e.g. "f'(x) =" or "y =" */
  prefixLatex?: string
  /**
   * The correct answer as shown (feedback, results, worksheet answers) when the question asks for another
   * form than `latex`, e.g. a line in standard form, "6x + y - 15 = 0", for the slope form "-6x + 15".
   * Shown as it is, with no prefix. It must be read by the checker as the same answer; the checker
   * always compares with `latex`.
   */
  displayLatex?: string
}

/** Multiple choice: exactly one choice has correct: true. */
export interface ChoiceAnswer {
  kind: 'choice'
  choices: Choice[]
}

export interface Choice {
  id: string
  /** markdown (may contain $latex$) */
  label: string
  correct: boolean
  /** if chosen, the feedback shows this misconception's explanation */
  misconceptionId?: string
}

/** Ordered tuple: a point (x, y), a vector [a, b, c], etc. Each slot is numeric. */
export interface TupleAnswer {
  kind: 'tuple'
  values: number[]
  /** per-slot exact LaTeX for solutions */
  latex: string[]
  /** per-slot labels shown beside each box, e.g. ["x", "y"] */
  labels?: string[]
  tolerance?: number
  /** "point" renders (a, b); "vector" renders [a, b, c] */
  style: 'point' | 'vector'
}

/** Unordered set of numbers, e.g. all critical numbers. Order doesn't matter; count must match. */
export interface SetAnswer {
  kind: 'set'
  values: number[]
  latex: string[]
  tolerance?: number
  /** e.g. "x =" */
  prefixLatex?: string
}

export type AnswerSpec = NumericAnswer | ExpressionAnswer | ChoiceAnswer | TupleAnswer | SetAnswer

/** What the student actually entered for one part. */
export type StudentResponse =
  | { kind: 'numeric'; latex: string }
  | { kind: 'expression'; latex: string }
  | { kind: 'choice'; choiceId: string }
  | { kind: 'tuple'; latex: string[] }
  | { kind: 'set'; latex: string }

/**
 * A predictable wrong answer and why it happens. For free-response parts,
 * `wrongAnswer` is what the student would get by making this mistake; the
 * checker compares the student's response against it to give targeted feedback.
 */
export interface Misconception {
  /** stable id, unique within the skill, e.g. "forgot-chain-rule" */
  id: string
  /** short label, e.g. "Forgot to multiply by the derivative of the inside" */
  label: string
  /** 1–3 sentences: why this is wrong and what to do instead (markdown) */
  explanation: string
  /** the wrong answer this mistake produces (same kind as the part's answer; omit for choice parts) */
  wrongAnswer?: Exclude<AnswerSpec, ChoiceAnswer>
}

export interface SolutionStep {
  /** what we do in this step and why (markdown) */
  text: string
  /** optional display math for the step's result */
  math?: string
}

export interface ProblemPart {
  id: string
  /** the question for this part (markdown); printed on paper as it is, so no typing instructions */
  prompt: string
  /** how to type this part's answer in the box (markdown); shown on screen under the prompt, never on paper */
  tip?: string
  answer: AnswerSpec
  misconceptions: Misconception[]
  /** worked solution for this part, in the SAME method the video teaches */
  steps: SolutionStep[]
}

/** Optional figure drawn above the problem. */
export interface FigureSpec {
  kind: 'graph'
  /** functions to plot, as JS expressions in x using Math.* (e.g. "x**2 - 3*x"), evaluated by the renderer only */
  functions: { expr: string; label?: string; dashed?: boolean }[]
  points?: { x: number; y: number; label?: string }[]
  xRange: [number, number]
  yRange: [number, number]
}

export interface Problem {
  skillId: string
  seed: number
  difficulty: Difficulty
  targetMisconception?: string
  /** shared setup text above the parts (markdown); printed on paper as it is, so no typing instructions */
  stem: string
  /**
   * How to type the answer in the box (markdown), e.g. "Type $\ln 7$ as $\ln(7)$.". Shown on screen
   * right under the stem, never on paper.
   */
  tip?: string
  parts: ProblemPart[]
  /** optional nudge shown on request in practice mode (never in timed unit tests or the exam) */
  hint?: string
  figure?: FigureSpec
  /** "Rewatch how this is done" link into the lesson video */
  video?: { lessonId: string; t: number; label?: string }
  /** expected time for an average student, seconds */
  estSeconds: number
  /**
   * Ontario achievement-chart category this item assesses (Growing Success):
   * KU = Knowledge/Understanding, APP = Application, TH = Thinking,
   * COM = Communication. Unit tests and the exam are sectioned and scored by category.
   */
  category?: AchievementCategory
  /** marks for this item on a unit test or the exam, shown as [3]; default = number of parts */
  marks?: number
  /**
   * Machine-readable facts for offline verification (never shown to students),
   * in SymPy syntax, e.g. { f: '3*x**2 - 5*x', answer: '6*x - 5', var: 'x' }.
   */
  meta?: Record<string, string | number | boolean>
}

export interface GenerateOptions {
  difficulty?: Difficulty
  /** generate an instance where this misconception is likely/visible (used by personalised review) */
  targetMisconception?: string
}

export interface Skill {
  /** globally unique, e.g. "mcv4u.derivatives.power-rule" */
  id: string
  title: string
  /** one-line description for the progress page */
  description: string
  lessonId: string
  /** every misconception id this skill can produce */
  misconceptionIds: string[]
  generate(rng: Rng, opts: GenerateOptions): Problem
}

// ---------------------------------------------------------------------------
// Checking
// ---------------------------------------------------------------------------

export type GenericMistake =
  | 'sign' // answer is the negative of the correct one
  | 'factor' // off by a constant factor
  | 'rounding' // close but outside tolerance
  | 'unsimplified' // (reserved) equivalent but the prompt demanded a form
  | 'unparseable' // could not read the input
  | 'blank'
  | 'partial-set' // set answer: some but not all values right
  | 'wrong-order' // tuple values right but in the wrong slots

export interface PartResult {
  partId: string
  correct: boolean
  /** matched misconception, if any */
  misconception?: Misconception
  generic?: GenericMistake
  /**
   * The answer as the checker read it, when that differs from what the box shows: the box ended a power
   * too early (3^2x shows as 3²x) or too late (e^(3x)(6x+7) with no → puts (6x+7) in the power), and the
   * reread matched (see powerReadings.ts).
   */
  readAs?: string
  /**
   * The answer as the checker read it when a number after \ln ran into a bracket: "3\ln 7(7^{x})" is read
   * as (3 ln 7)(7ˣ), the way the course writes it, not 3 ln(7·7ˣ) (see lnReadings.ts). A screen may say so.
   */
  lnReadAs?: string
}

export interface ProblemResult {
  correct: boolean // all parts correct
  parts: PartResult[]
}
