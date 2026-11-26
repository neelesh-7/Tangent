/** Dev-only gallery content: every answer kind, feedback states, timer, navigator, graph. */
import { useState, type ReactNode } from 'react'
import { checkProblem } from '../../../engine/api'
import type { Problem, ProblemResult, StudentResponse } from '../../../engine/types'
import { Graph } from '../../graph/Graph'
import { Container } from '../../layout/Container'
import { MathText } from '../../math/MathText'
import { Button } from '../../ui/Button'
import { ActionBar } from '../ActionBar'
import { sampleProblems } from '../__fixtures__/sampleProblems'
import { FeedbackPanel } from '../FeedbackPanel'
import { LevelBadge } from '../Marks'
import { ontarioLevel } from '../ontario'
import { ProblemCard } from '../ProblemCard'
import { QuizNavigator } from '../QuizNavigator'
import { QuizTimer } from '../QuizTimer'
import { isProblemAnswered, normaliseResponses, type Responses } from '../responses'
import { SessionProgress } from '../SessionProgress'
import { SkillBreakdown } from '../SkillBreakdown'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 border-t border-line pt-8">
      <h2 className="text-medium text-ink">{title}</h2>
      {children}
    </section>
  )
}

function Harness({ problem, index }: { problem: Problem; index: number }) {
  const [responses, setResponses] = useState<Responses>({})
  const [result, setResult] = useState<ProblemResult | null>(null)
  const check = () => {
    if (result) return
    setResult(checkProblem(problem, normaliseResponses(problem, responses)))
  }
  return (
    <div data-testid={`fixture-${index}`} className="space-y-5 border-t border-line pt-8">
      <ProblemCard
        problem={problem}
        responses={responses}
        onResponseChange={(id: string, r: StudentResponse | null) => setResponses((prev) => ({ ...prev, [id]: r }))}
        onSubmit={check}
        result={result}
        label={`Question ${index + 1}`}
        allowHint
      />
      <div className="flex flex-wrap gap-3">
        <Button onClick={check} aria-disabled={!isProblemAnswered(problem, responses) || undefined}>
          Check
        </Button>
        <Button variant="secondary" onClick={() => setResult(checkProblem(problem, normaliseResponses(problem, {})))}>
          Show me how
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setResponses({})
            setResult(null)
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}

/** One fixed outcome of the feedback panel (right, partly right, wrong, nothing entered), checked for real. */
function Outcome({ problem, responses, tier }: { problem: Problem; responses: Responses; tier?: 'hint' | 'full' }) {
  const result = checkProblem(problem, normaliseResponses(problem, responses))
  return <FeedbackPanel problem={problem} result={result} responses={responses} tier={tier} />
}

const [powerRule, , , vectors] = sampleProblems

export function GalleryApp() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  return (
    <div className="min-h-dvh bg-canvas pb-24">
      <Container className="space-y-10 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-large text-ink">Problem UI gallery</h1>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const next = !dark
              setDark(next)
              document.documentElement.dataset.theme = next ? 'dark' : 'light'
            }}
          >
            {dark ? 'Light' : 'Dark'} mode
          </Button>
        </div>

        <div className="max-w-[48rem] space-y-10">
          <Section title="Maths text">
            <MathText
              block
              source={
                '**Power rule:** if $f(x) = x^n$ then $f\'(x) = nx^{n-1}$.\n\nIt costs \\$5 and *italic* text.\nLine two. Display: $$\\frac{d}{dx}\\left[x^2\\right] = 2x$$ Unterminated $5 and <script>alert(1)</script>'
              }
              className="text-lg text-ink"
            />
          </Section>

          <Section title="Progress, navigator and timers">
            <SessionProgress statuses={['correct', 'wrong', 'correct', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending']} current={3} minutesLeft={11.4} />
            <QuizNavigator
              count={9}
              current={2}
              answered={[true, true, false, true, false, false, false, false, false]}
              partial={[false, false, false, false, true, false, false, false, false]}
              flagged={[false, true, false, false, false, true, false, false, false]}
              onSelect={() => {}}
            />
            <div className="flex flex-wrap gap-3">
              <QuizTimer remainingSec={812} limitSec={1200} />
              <QuizTimer remainingSec={271} limitSec={1200} />
              <QuizTimer remainingSec={44} limitSec={1200} />
            </div>
          </Section>

          <Section title="Levels and skill bars">
            <div className="flex flex-wrap gap-2">
              {[85, 74, 64, 55, 30].map((pct) => (
                <LevelBadge key={pct} level={ontarioLevel(pct)} size="md" />
              ))}
            </div>
            <SkillBreakdown
              rows={[
                { skillId: 'fixture.power-rule', correct: 3, total: 3, levelBefore: 'familiar', levelAfter: 'proficient' },
                { skillId: 'fixture.tangent-slope', correct: 1, total: 2, levelBefore: 'proficient', levelAfter: 'familiar' },
                { skillId: 'fixture.concept', correct: 0, total: 2, levelAfter: 'attempted' },
              ]}
            />
          </Section>

          <Section title="Feedback: every outcome">
            {powerRule ? <Outcome problem={powerRule} responses={{ a: { kind: 'expression', latex: '12x^2-10x+7' } }} /> : null}
            {vectors ? (
              <Outcome
                problem={vectors}
                responses={{ a: { kind: 'tuple', latex: ['3', '3', '1'] }, b: { kind: 'tuple', latex: ['2', '1'] } }}
              />
            ) : null}
            {powerRule ? <Outcome problem={powerRule} responses={{ a: { kind: 'expression', latex: '4x^2-5x+7' } }} tier="hint" /> : null}
            {powerRule ? <Outcome problem={powerRule} responses={{ a: { kind: 'expression', latex: '4x^2-5x+7' } }} /> : null}
            {powerRule ? <Outcome problem={powerRule} responses={{}} /> : null}
          </Section>

          <Section title="Graph">
            <div className="max-w-md rounded-card border border-line bg-surface p-2">
              <Graph
                spec={{
                  kind: 'graph',
                  functions: [
                    { expr: '1/x', label: 'y = 1/x' },
                    { expr: 'Math.tan(x)', dashed: true, label: 'tan' },
                    { expr: 'x*x/4 - 2', label: 'parabola' },
                    { expr: '-x', label: 'line' },
                    { expr: 'Math.sin(x)+1', label: 'sine' },
                  ],
                  xRange: [-5, 5],
                  yRange: [-5, 5],
                }}
              />
            </div>
          </Section>

          {sampleProblems.map((p, i) => (
            <Harness key={p.skillId} problem={p} index={i} />
          ))}
        </div>
      </Container>
      <ActionBar>
        <span className="flex-1 text-body text-muted">Sticky action bar (phones)</span>
        <Button>Check</Button>
      </ActionBar>
    </div>
  )
}
