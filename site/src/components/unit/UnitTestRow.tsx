import type { Lesson, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
import { assessmentMeta, formatDuration, levelLabel, shortDate, unitTestBest, unitTestInfo } from '../course/assessmentInfo'
import { paths, unitLabel } from '../course/courseHelpers'
import { keepTogether } from '../home/keepTogether'
import { unitTestLockReason } from '../lesson/unitTest'
import { Button } from '../ui/Button'
import { LockIcon, RotateIcon } from '../ui/Icon'
import { Row } from '../ui/Rows'

/** "The Power Rule, The Quotient Rule and First Principles" */
function listTitles(lessons: readonly Lesson[]): string {
  const t = lessons.map((l) => l.title)
  if (t.length <= 1) return t.join('')
  return `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}`
}

/**
 * The unit's timed test on the Unit page, as a row like the home page's "Tests and exam"
 * (components/home/TestsAndExam.tsx): how long it takes in the left column, "Unit 1 test" (the
 * whole row links to it), and beside it on wide screens everything the unit page's test card said:
 * the invitation, what it covers, its questions and marks, the best result, and the buttons to
 * start (or resume, or retake) it and to take the untimed practice version. Locked (not a link)
 * while it has no questions: until a lesson in the unit has practice questions (a lesson published
 * from the admin dashboard has a video and no practice), or before anything is recorded.
 */
export function UnitTestRow({ unit, progress }: { unit: Unit; progress: ProgressState }) {
  const info = unitTestInfo(unit)
  const name = `${unitLabel(unit)} test`

  if (info.questions === 0) {
    return (
      <Row
        title={name}
        layout="split"
        aside={
          <span className="grid min-h-11 place-items-center text-label text-ink">
            <LockIcon size={20} className="size-[0.8em]" />
          </span>
        }
        metaClassName="text-ink"
        meta={unitTestLockReason(unit)}
      />
    )
  }

  const best = unitTestBest(progress, unit)
  const covers = info.partial
    ? `Covers the ${info.lessons.length === 1 ? 'lesson that is' : `${info.lessons.length} lessons that are`} recorded: ${listTitles(info.lessons)}.`
    : null
  // a test left running in this browser: the button resumes it (the clock kept going)
  const running = runningAssessment(assessmentKeys.unitTest(unit.id), progress)
  const start = running ? resumeLabel(running) : best ? 'Retake with new questions' : 'Start unit test'

  return (
    <Row
      label={keepTogether(formatDuration(info.minutes))}
      title={name}
      to={paths.unitTest(unit.id)}
      stretch
      layout="split"
      metaClassName="text-ink"
      meta={
        <>
          <p className="font-medium">{best ? 'Take the unit test again' : 'Ready for the unit test?'}</p>
          <p className="mt-1 max-w-[52ch]">
            At least one question on every lesson in this unit, timed like a real test. You’ll see your marks and every solution when you hand it in.
          </p>
          <p className="mt-3 font-medium">{assessmentMeta(info, { marks: true })} · timed</p>
          {covers ? <p className="mt-1 max-w-[52ch]">{covers}</p> : null}
          {best ? (
            <p className="mt-1">
              Best: <strong className="font-medium">{levelLabel(best)}</strong> · {shortDate(best.at)}
              {best.attempts > 1 ? ` · ${best.attempts} attempts` : ''}
            </p>
          ) : null}
          {/* above the row's stretched link, so each button is its own target */}
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button to={paths.unitTest(unit.id)} variant={running ? 'primary' : 'secondary'} leading={best && !running ? <RotateIcon size={16} /> : undefined}>
              {start}
            </Button>
            <Button to={paths.unitTest(unit.id, true)} variant="ghost">
              Untimed practice version
            </Button>
          </div>
        </>
      }
    />
  )
}
