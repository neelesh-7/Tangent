import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { unitIdFromKey } from '../content'
import { useParams, useSearchParams } from 'react-router-dom'
import { courses } from '../content/index'
import type { Course, Unit } from '../content/types'
import type { ProblemRef } from '../engine/api'
import { buildUnitTest, readyLessonsOf, unitTestBlueprint } from '../engine/assessments'
import { useProgress } from '../lib/progress/store'
import { ontarioLevel, sessionScorePct } from '../lib/progress/selectors'
import type { ProgressState } from '../lib/progress/types'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { paths } from '../components/course/courseHelpers'
import { AssessmentIntro, type IntroSectionRow } from '../components/assessment/AssessmentIntro'
import { StateScreen } from '../components/assessment/introParts'
import { calculatorRule, coverageHeading, shortDate, timedRules, timeNote } from '../components/assessment/copy'
import { assessmentKeys } from '../components/assessment/storage'
import { TimedAssessment, type IntroRenderProps } from '../components/assessment/TimedAssessment'
import { CategoryName } from '../components/problem/Marks'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { BookIcon, ClockIcon, StopwatchIcon } from '../components/ui/Icon'

function findUnit(unitId: string): { course: Course; unit: Unit } | undefined {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === unitId)
    if (unit) return { course, unit }
  }
  return undefined
}

/**
 * /test/:unitId — timed unit test (~30 min): at least one question on every
 * recorded lesson in the unit, Ontario sections and marks, Level results.
 * ?mode=untimed — the practice version: same kind of test, no clock, instant
 * feedback, and it doesn't count toward the best result.
 */
export default function UnitTestPage() {
  const { unitId: unitParam = '' } = useParams()
  const unitId = unitIdFromKey(unitParam)
  const [params] = useSearchParams()
  const found = findUnit(unitId)
  const untimed = params.get('mode') === 'untimed'
  useDocumentTitle(found ? `Unit ${found.unit.number} test${untimed ? ' (practice)' : ''}` : 'Unit test')

  // focus mode, on the site's grid; the timed test brings its own page column (its status bar spans the screen)
  return (
    <div className="pb-[calc(3rem+4vw)]">
      {!found ? (
        <Missing>
          <StateScreen
            level={1}
            icon={<BookIcon size={22} />}
            title="We couldn’t find that unit test"
            actions={
              <Button to={paths.units()} variant="primary">
                All units
              </Button>
            }
          >
            The link may be old or mistyped. Open the unit from the Units page instead.
          </StateScreen>
        </Missing>
      ) : readyLessonsOf(found.unit).length === 0 ? (
        <Missing>
          <StateScreen
            level={1}
            icon={<ClockIcon size={22} />}
            title="Unit test unlocks when lessons are recorded"
            actions={
              <>
                <Button to={paths.unit(found.course, found.unit)} variant="primary">
                  Go to Unit {found.unit.number}
                </Button>
                <Button to={paths.course(found.course)} variant="secondary">
                  {found.course.code || found.course.title} lessons
                </Button>
              </>
            }
          >
            None of the lessons in Unit {found.unit.number}: {found.unit.title} has a video yet. The test will cover each lesson once its video is recorded.
          </StateScreen>
        </Missing>
      ) : untimed ? (
        <Container>
          <UntimedUnitTest key={`${found.unit.id}|untimed`} course={found.course} unit={found.unit} />
        </Container>
      ) : (
        <TimedUnitTest key={found.unit.id} course={found.course} unit={found.unit} />
      )}
    </div>
  )
}

/** A not-found or not-yet state on the page's grid (StateScreen keeps its text at a reading width). */
function Missing({ children }: { children: ReactNode }) {
  return <Container>{children}</Container>
}

function coverage(course: Course, unit: Unit) {
  const ready = readyLessonsOf(unit)
  return {
    heading: coverageHeading(ready.length, unit.lessons.length, 'unit'),
    lessons: ready.map((l) => ({ id: l.id, title: l.title, href: paths.lesson(course, unit, l) })),
    note: ready.length < unit.lessons.length ? 'Lessons without a video yet aren’t on the test. More questions appear as lessons are recorded.' : undefined,
  }
}

/** Best finished timed attempt at this unit's test. */
function bestTimed(s: ProgressState, unitId: string): { pct: number; at: number } | null {
  let best: { pct: number; at: number } | null = null
  for (const x of s.sessions) {
    if (x.mode !== 'unit-test' || x.finishedAt === null || x.variant === 'untimed' || x.scope?.id !== unitId) continue
    const pct = sessionScorePct(x)
    if (pct !== null && (best === null || pct > best.pct)) best = { pct, at: x.finishedAt }
  }
  return best
}

function TimedUnitTest({ course, unit }: { course: Course; unit: Unit }) {
  const progress = useProgress()
  const build = useCallback(() => buildUnitTest(unit), [unit])
  const scope = useMemo(() => ({ kind: 'unit' as const, id: unit.id }), [unit.id])
  const blueprint = useMemo(() => unitTestBlueprint(unit), [unit])
  const best = bestTimed(progress, unit.id)
  const label = `Unit ${unit.number} test`

  const renderIntro = ({ draft, layout, minutes, marks, onStart, startError, notice }: IntroRenderProps) => {
    const sections: IntroSectionRow[] = layout.sections.map((sec) => ({
      key: sec.key,
      letter: sec.letter,
      title: <CategoryName category={sec.category} />,
      questions: sec.indices.length,
      marks: sec.marks,
    }))
    const note = timeNote(minutes, blueprint.targetMinutes, 'test', blueprint.partial, draft.length <= blueprint.skills)
    const calculator = calculatorRule([unit.number], 'test')
    return (
      <AssessmentIntro
        back={{ to: paths.unit(course, unit), label: `Unit ${unit.number}: ${unit.title}` }}
        eyebrow={`${course.code ? `${course.code} · ` : ''}${label}`}
        title={unit.title}
        lead="At least one question on every lesson in this unit, timed like a real test. You’ll see your marks and every solution when you hand it in."
        notice={notice}
        questions={draft.length}
        marks={marks}
        minutes={minutes}
        coverage={coverage(course, unit)}
        sections={sections}
        rules={[...(calculator ? [calculator] : []), ...timedRules('test')]}
        startLabel="Start unit test"
        onStart={onStart}
        error={startError}
        secondary={
          <Button to={paths.unitTest(unit.id, true)} size="lg" variant="ghost">
            Untimed practice version
          </Button>
        }
      >
        {note || best ? (
          <div className="mt-8 max-w-[62ch] space-y-2 text-body">
            {note ? <p className="text-muted">{note}</p> : null}
            {best ? (
              <p className="font-medium text-ink">
                Best: {ontarioLevel(best.pct) === 'R' ? 'R' : `Level ${ontarioLevel(best.pct)}`} ({best.pct}%) · {shortDate(best.at)}. Retakes use new questions.
              </p>
            ) : null}
          </div>
        ) : null}
      </AssessmentIntro>
    )
  }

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
      course={course}
      nextFrom={{ unitId: unit.id }}
      back={{ to: paths.unit(course, unit), label: `Back to Unit ${unit.number}` }}
      renderIntro={renderIntro}
    />
  )
}

/** The practice version: same kind of test, no clock, instant feedback, not counted toward the best result. */
function UntimedUnitTest({ course, unit }: { course: Course; unit: Unit }) {
  const [run, setRun] = useState<{ id: number; refs: ProblemRef[] } | null>(null)
  const scope = useMemo(() => ({ kind: 'unit' as const, id: unit.id }), [unit.id])
  const blueprint = useMemo(() => unitTestBlueprint(unit), [unit])
  useEffect(() => warmUp(), [])
  const start = () => setRun((prev) => ({ id: (prev?.id ?? 0) + 1, refs: buildUnitTest(unit) }))

  if (run) {
    return (
      <>
        <h1 className="sr-only">
          Unit {unit.number} test, practice version: {unit.title}
        </h1>
        <PracticeRunner key={run.id} mode="unit-test" variant="untimed" scope={scope} refs={run.refs} lessonId={null} onRestart={start} focusOnStart />
      </>
    )
  }

  return (
    <AssessmentIntro
      back={{ to: paths.unit(course, unit), label: `Unit ${unit.number}: ${unit.title}` }}
      eyebrow={`Unit ${unit.number} test · practice version`}
      title={unit.title}
      lead="The same kind of test with no clock and instant feedback after each question. It doesn’t count toward your best result."
      questions={blueprint.questions}
      minutes={null}
      aboutMinutes={blueprint.minutes}
      coverage={coverage(course, unit)}
      rules={[
        'At least one question on every recorded lesson in the unit, in the order of a real test.',
        'Miss one and you’ll see what probably went wrong, then get one more try before the full solution.',
        'Only the timed test counts toward your best result.',
      ]}
      startLabel="Start practice version"
      onStart={start}
      secondary={
        <Button to={paths.unitTest(unit.id)} size="lg" variant="ghost" leading={<StopwatchIcon size={18} />}>
          Timed version
        </Button>
      }
    />
  )
}
