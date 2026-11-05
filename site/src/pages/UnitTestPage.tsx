import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { courses } from '../content/index'
import type { Unit } from '../content/types'
import type { ProblemRef } from '../engine/api'
import { buildUnitTest, readyLessonsOf, unitTestBlueprint } from '../engine/assessments'
import { useProgress } from '../lib/progress/store'
import { sessionScorePct } from '../lib/progress/selectors'
import type { ProgressState } from '../lib/progress/types'
import { unitTestLabel } from '../components/course/lessonOrder'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { LESSONS_CRUMB } from '../components/layout/crumbs'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { calculatorNote } from '../components/assessment/copy'
import { assessmentKeys } from '../components/assessment/storage'
import { TestIntro } from '../components/assessment/TestIntro'
import { TimedAssessment, type IntroRenderProps } from '../components/assessment/TimedAssessment'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { BookIcon } from '../components/ui/Icon'

function findUnit(unitId: string): Unit | undefined {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === unitId)
    if (unit) return unit
  }
  return undefined
}

/**
 * /test/:unitId — the timed unit test (~30 min): every skill of every lesson in the unit at
 * least once, Ontario sections and marks, results with a worked solution for each question.
 * ?mode=untimed — the same kind of test with no clock and instant feedback (old links).
 */
export default function UnitTestPage() {
  const { unitId = '' } = useParams()
  const [params] = useSearchParams()
  const unit = findUnit(unitId)
  const untimed = params.get('mode') === 'untimed'
  const label = unit ? unitTestLabel(unit) : 'Unit test'
  useDocumentTitle(untimed ? `${label} (untimed)` : label)

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <Breadcrumb items={[LESSONS_CRUMB, { label }]} className="mb-4" />
      {!unit || readyLessonsOf(unit).length === 0 ? (
        <EmptyState
          level={1}
          icon={<BookIcon size={22} />}
          title="We couldn’t find that unit test"
          actions={
            <Button to="/" variant="primary">
              Back to lessons
            </Button>
          }
        >
          The link may be old or mistyped. The tests are listed under “Test yourself” on the Lessons page.
        </EmptyState>
      ) : untimed ? (
        <UntimedUnitTest key={`${unit.id}|untimed`} unit={unit} />
      ) : (
        <TimedUnitTest key={unit.id} unit={unit} />
      )}
    </div>
  )
}

/** Best finished timed attempt at this unit's test. */
function bestTimed(s: ProgressState, unitId: string): number | null {
  let best: number | null = null
  for (const x of s.sessions) {
    if (x.mode !== 'unit-test' || x.finishedAt === null || x.variant === 'untimed' || x.scope?.id !== unitId) continue
    const pct = sessionScorePct(x)
    if (pct !== null && (best === null || pct > best)) best = pct
  }
  return best
}

function TimedUnitTest({ unit }: { unit: Unit }) {
  const progress = useProgress()
  const build = useCallback(() => buildUnitTest(unit), [unit])
  const scope = useMemo(() => ({ kind: 'unit' as const, id: unit.id }), [unit.id])
  const blueprint = useMemo(() => unitTestBlueprint(unit), [unit])
  const best = bestTimed(progress, unit.id)
  const label = unitTestLabel(unit)

  const renderIntro = ({ draft, minutes, onStart, startError, notice }: IntroRenderProps) => (
    <TestIntro
      title={label}
      questions={draft.length}
      minutes={minutes}
      facts={[calculatorNote([unit.number])]}
      best={best}
      notice={notice}
      error={startError}
      startLabel="Start the test"
      onStart={onStart}
    />
  )

  return (
    <TimedAssessment
      storageKey={assessmentKeys.unitTest(unit.id)}
      mode="unit-test"
      scope={scope}
      build={build}
      minutes={blueprint.minutes}
      noun="test"
      label={label}
      title={unit.title}
      renderIntro={renderIntro}
    />
  )
}

/** The untimed version: same kind of test, no clock, instant feedback, no effect on levels. */
function UntimedUnitTest({ unit }: { unit: Unit }) {
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] } | null>(null)
  const scope = useMemo(() => ({ kind: 'unit' as const, id: unit.id }), [unit.id])
  const blueprint = useMemo(() => unitTestBlueprint(unit), [unit])
  useEffect(() => warmUp(), [])
  const start = () => setRun((prev) => ({ id: (prev?.id ?? 0) + 1, refs: buildUnitTest(unit) }))
  const label = unitTestLabel(unit)

  if (run) {
    return (
      <>
        <h1 className="sr-only">{label}, untimed</h1>
        <PracticeRunner key={run.id} mode="unit-test" variant="untimed" scope={scope} refs={run.refs} lessonId={null} onRestart={start} focusOnStart />
      </>
    )
  }

  return (
    <TestIntro
      title={`${label} (untimed)`}
      questions={blueprint.questions}
      minutes={blueprint.minutes}
      facts={['No clock', calculatorNote([unit.number])]}
      startLabel="Start"
      onStart={start}
    />
  )
}
