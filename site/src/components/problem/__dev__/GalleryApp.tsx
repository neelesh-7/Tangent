/** Dev-only gallery content: every answer kind, feedback states, timer, navigator, graph. */
import { useState } from 'react'
import { checkProblem } from '../../../engine/api'
import type { Problem, ProblemResult, StudentResponse } from '../../../engine/types'
import { Graph } from '../../graph/Graph'
import { MathText } from '../../math/MathText'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { ActionBar } from '../ActionBar'
import { sampleProblems } from '../__fixtures__/sampleProblems'
import { ProblemCard } from '../ProblemCard'
import { QuizNavigator } from '../QuizNavigator'
import { QuizTimer } from '../QuizTimer'
import { isProblemAnswered, normaliseResponses, type Responses } from '../responses'
import { SessionProgress } from '../SessionProgress'

function Harness({ problem, index }: { problem: Problem; index: number }) {
  const [responses, setResponses] = useState<Responses>({})
  const [result, setResult] = useState<ProblemResult | null>(null)
  const check = () => {
    if (result) return
    setResult(checkProblem(problem, normaliseResponses(problem, responses)))
  }
  return (
    <Card padding="lg" data-testid={`fixture-${index}`}>
      <ProblemCard
        problem={problem}
        responses={responses}
        onResponseChange={(id: string, r: StudentResponse | null) => setResponses((prev) => ({ ...prev, [id]: r }))}
        onSubmit={check}
        result={result}
        label={`Question ${index + 1}`}
        allowHint
      />
      <div className="mt-5 flex gap-3">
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
    </Card>
  )
}

export function GalleryApp() {
  const [dark, setDark] = useState(false)
  return (
    <div className="min-h-dvh bg-canvas pb-24">
      <div className="mx-auto max-w-[760px] space-y-8 px-4 py-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold text-ink">Problem UI gallery</h1>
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

        <Card>
          <MathText
            block
            source={
              '**Power rule:** if $f(x) = x^n$ then $f\'(x) = nx^{n-1}$.\n\nIt costs \\$5 and *italic* text.\nLine two. Display: $$\\frac{d}{dx}\\left[x^2\\right] = 2x$$ Unterminated $5 and <script>alert(1)</script>'
            }
            className="text-lg text-ink"
          />
        </Card>

        <Card>
          <SessionProgress statuses={['correct', 'wrong', 'correct', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending', 'pending']} current={3} minutesLeft={11.4} />
        </Card>

        <Card className="space-y-4">
          <QuizNavigator
            count={9}
            current={2}
            answered={[true, true, false, true, false, false, false, false, false]}
            flagged={[false, true, false, false, false, true, false, false, false]}
            onSelect={() => {}}
          />
          <div className="flex flex-wrap gap-3">
            <QuizTimer remainingSec={812} limitSec={1200} />
            <QuizTimer remainingSec={271} limitSec={1200} />
            <QuizTimer remainingSec={44} limitSec={1200} />
          </div>
        </Card>

        <Card>
          <Graph spec={{ kind: 'graph', functions: [{ expr: '1/x', label: 'y = 1/x' }, { expr: 'Math.tan(x)', dashed: true }], xRange: [-5, 5], yRange: [-5, 5] }} />
        </Card>

        {sampleProblems.map((p, i) => (
          <Harness key={p.skillId} problem={p} index={i} />
        ))}
      </div>
      <ActionBar>
        <span className="flex-1 text-sm text-muted">Sticky action bar (phones)</span>
        <Button>Check</Button>
      </ActionBar>
    </div>
  )
}
