/** Dev-only: renders the unit test / practice / worksheet / review screens on the categorised fixture lesson, with an answer key. */
import { useCallback, useEffect, useState } from 'react'
import { answerToLatex, buildPracticeSet, type ProblemRef } from '../../../engine/api'
import { buildUnitTest, unitTestBlueprint } from '../../../engine/assessments'
import { getProgress, replaceProgress, resetProgress } from '../../../lib/progress/store'
import { AssessmentIntro } from '../../assessment/AssessmentIntro'
import { timedRules } from '../../assessment/copy'
import { assessmentKeys } from '../../assessment/storage'
import { TimedAssessment } from '../../assessment/TimedAssessment'
import { ReviewScreen } from '../../../pages/ReviewPage'
import { Worksheet } from '../../../pages/WorksheetPage'
import { Container } from '../../layout/Container'
import { Tex } from '../../math/MathText'
import { Button } from '../../ui/Button'
import { FIXTURE_LESSON_ID, ontarioFixtureCourse, ontarioFixtureLocation, ontarioFixtureSkills, ontarioFixtureUnit } from '../__fixtures__/ontarioQuiz'
import { itemMarks, sectionOf } from '../ontario'
import { PracticeRunner } from '../PracticeRunner'
import { generateEntries } from '../problemSet'
import '../worksheet.css'

function AnswerKey({ refs }: { refs: ProblemRef[] }) {
  const { entries } = generateEntries(refs)
  return (
    <details data-testid="answer-key" className="fixed bottom-2 left-2 z-50 max-h-[45vh] max-w-sm overflow-auto rounded-lg border border-line bg-surface p-2 text-xs shadow-lift">
      <summary className="cursor-pointer font-bold text-ink">Answer key (dev)</summary>
      <ol className="mt-1 space-y-1">
        {entries.map(({ problem }, i) => (
          <li key={i} className="text-ink">
            <strong>
              {i + 1}. {sectionOf(problem)} [{itemMarks(problem)}]
            </strong>{' '}
            {problem.parts.map((p) => (
              <span key={p.id} className="mr-2" data-answer={answerToLatex(p)}>
                {p.id}: {p.answer.kind === 'choice' ? `choice ${p.answer.choices.find((c) => c.correct)?.id}` : <Tex latex={answerToLatex(p)} />}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </details>
  )
}

const TEST_KEY = assessmentKeys.unitTest(ontarioFixtureUnit.id)

/** Answer key for the test saved in storage (polled; dev only). */
function TestKey() {
  const [refs, setRefs] = useState<ProblemRef[]>([])
  useEffect(() => {
    const read = () => {
      try {
        const k = `tangent.assessment.v1.${TEST_KEY}`
        const raw = window.localStorage.getItem(k) ?? window.sessionStorage.getItem(k)
        const next = raw ? ((JSON.parse(raw) as { refs: ProblemRef[] }).refs ?? []) : []
        setRefs((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
      } catch {
        setRefs([])
      }
    }
    read()
    const id = window.setInterval(read, 800)
    return () => window.clearInterval(id)
  }, [])
  return refs.length ? <AnswerKey refs={refs} /> : null
}

function TestView() {
  const build = useCallback(() => buildUnitTest(ontarioFixtureUnit), [])
  const fixtureMinutes = unitTestBlueprint(ontarioFixtureUnit).minutes
  return (
    <>
      <TimedAssessment
        storageKey={TEST_KEY}
        mode="unit-test"
        scope={{ kind: 'unit', id: ontarioFixtureUnit.id }}
        build={build}
        minutes={fixtureMinutes}
        noun="test"
        label={`Unit ${ontarioFixtureUnit.number} test`}
        title={ontarioFixtureUnit.title}
        course={ontarioFixtureCourse}
        back={{ to: '/', label: 'Back' }}
        renderIntro={({ draft, minutes, marks, onStart, startError, notice }) => (
          <AssessmentIntro
            eyebrow={`Unit ${ontarioFixtureUnit.number} test (fixture)`}
            title={ontarioFixtureUnit.title}
            notice={notice}
            questions={draft.length}
            marks={marks}
            minutes={minutes}
            rules={timedRules('test')}
            startLabel="Start unit test"
            onStart={onStart}
            error={startError}
          />
        )}
      />
      <TestKey />
    </>
  )
}

function PracticeView() {
  const [run, setRun] = useState(() => ({ id: 1, refs: buildPracticeSet(ontarioFixtureLocation.lesson) }))
  return (
    <>
      <PracticeRunner
        key={run.id}
        mode="practice"
        refs={run.refs}
        lessonId={FIXTURE_LESSON_ID}
        onRestart={() => setRun((prev) => ({ id: prev.id + 1, refs: buildPracticeSet(ontarioFixtureLocation.lesson) }))}
      />
      <AnswerKey refs={run.refs} />
    </>
  )
}

/** Marks the first fixture question types as due for spaced review (what the progress builder's scheduler would do). */
function seedDue() {
  const s = getProgress()
  const now = Date.now()
  const skills = { ...s.skills }
  ontarioFixtureSkills.slice(0, 3).forEach((sk, i) => {
    const cur = skills[sk.id] ?? { skillId: sk.id, level: 'proficient' as const, correct: 2, total: 2, streak: 2, lastSeen: now - 9 * 86_400_000, misconceptions: {}, openMisconceptions: [] }
    skills[sk.id] = { ...cur, reviewStage: 1, nextReviewAt: now - (i + 1) * 3_600_000 }
  })
  replaceProgress({ ...s, skills, updatedAt: now })
  window.location.reload()
}

export function OntarioHarness({ view }: { view: string }) {
  const loc = ontarioFixtureLocation
  if (view === 'worksheet') {
    return (
      <div className="tg-worksheet min-h-dvh bg-canvas text-ink">
        <Worksheet loc={loc} />
      </div>
    )
  }
  // the views sit on the site's grid as on the real pages (the timed test brings its own Container)
  return (
    <div className="min-h-dvh bg-canvas pb-24" style={{ ['--app-header-h' as string]: '0px' }}>
      <Container className="pt-5 sm:pt-8">
        <div className="mb-4 flex flex-wrap gap-2" data-print-hide>
          {['test', 'practice', 'worksheet', 'review'].map((v) => (
            <Button key={v} size="sm" variant={v === view ? 'primary' : 'secondary'} href={`?view=${v}`}>
              {v}
            </Button>
          ))}
          {view === 'review' ? (
            <Button size="sm" variant="ghost" onClick={seedDue}>
              Seed due review
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              resetProgress()
              window.localStorage.removeItem(`tangent.assessment.v1.${TEST_KEY}`)
              window.sessionStorage.clear()
              window.location.reload()
            }}
          >
            Reset all
          </Button>
        </div>
      </Container>
      {view === 'test' ? (
        <TestView />
      ) : (
        <Container className="pb-10">{view === 'practice' ? <PracticeView /> : <ReviewScreen lessonId={undefined} loc={undefined} />}</Container>
      )}
    </div>
  )
}
