/**
 * The home page's "Tests and exam" rows (imdday's timetable): one per unit test, then the course
 * exam, each with its facts and, where this browser knows them, the learner's best result or a test
 * left running. Pure (apart from reading a running test from storage), so the rows and their links
 * can be tested.
 */
import type { Course } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
import { CALCULUS_EXAM_TITLE } from '../course/AssessmentCards'
import {
  examBest,
  examInfo,
  formatDuration,
  levelLabel,
  shortDate,
  unitTestBest,
  unitTestInfo,
  type AssessmentInfo,
  type BestResult,
} from '../course/assessmentInfo'
import { paths, unitLabel } from '../course/courseHelpers'
import { unitTestLockReason } from '../lesson/unitTest'

export interface TestRow {
  key: string
  /** the left column: how long it takes ("35 min"), kept from breaking inside a number and its unit */
  label: string
  title: string
  /** lines of facts under or beside the title */
  facts: string[]
  /** the learner's state: best result, a test to resume, or locked; null when there is nothing to say */
  status: string | null
  /** where the row goes; null when it is locked */
  href: string | null
}

/** "1 h 30 min" with no-break spaces inside each number and unit, so a narrow column breaks as "1 h" / "30 min". */
export function keepTogether(text: string): string {
  return text.replace(/(\d) (h|min)\b/g, '$1 $2')
}

function questionsLine(info: AssessmentInfo): string {
  const parts = [`${info.questions} ${info.questions === 1 ? 'question' : 'questions'}`]
  if (info.marks) parts.push(`${info.marks} marks`)
  parts.push('timed')
  return parts.join(' · ')
}

function bestLine(best: BestResult | null): string | null {
  if (!best) return null
  return `Best: ${levelLabel(best)} · ${shortDate(best.at)}${best.attempts > 1 ? ` · ${best.attempts} attempts` : ''}`
}

/**
 * Why the course exam has no questions yet, in the words of its locked page (ExamLocked in
 * assessment/LockedScreens.tsx), for its row here and its card (course/AssessmentCards.tsx). Its
 * questions come from the practice of recorded lessons, and a lesson published from the admin
 * dashboard has a video and no practice: then it opens once a lesson has practice questions. Before
 * anything is recorded, the words a unit test with nothing recorded uses (unitTestLockReason).
 */
export function examLockReason(course: Course): string {
  return course.units.some((u) => u.lessons.some((l) => l.status === 'ready'))
    ? `The exam opens once a lesson in ${course.title} has practice questions.`
    : 'Unlocks when lessons are recorded.'
}

export function testRows(course: Course, progress: ProgressState, now: number = Date.now()): TestRow[] {
  const rows: TestRow[] = []

  for (const unit of course.units) {
    const info = unitTestInfo(unit)
    const title = `${unitLabel(unit)} test`
    if (info.questions === 0) {
      // a unit whose recorded lessons have no practice yet says so, not that nothing is recorded
      rows.push({ key: unit.id, label: '', title, facts: [unit.title], status: unitTestLockReason(unit), href: null })
      continue
    }
    const running = runningAssessment(assessmentKeys.unitTest(unit.id), progress, now)
    rows.push({
      key: unit.id,
      label: keepTogether(formatDuration(info.minutes)),
      title,
      facts: [unit.title, questionsLine(info)],
      status: running ? resumeLabel(running) : bestLine(unitTestBest(progress, unit)),
      href: paths.unitTest(unit.id),
    })
  }

  const exam = examInfo(course)
  if (exam.questions === 0) {
    rows.push({ key: 'exam', label: '', title: CALCULUS_EXAM_TITLE, facts: [], status: examLockReason(course), href: null })
  } else {
    const running = runningAssessment(assessmentKeys.exam(course.id), progress, now)
    const covers = exam.lessons.length === 1 ? 'Covers the 1 recorded lesson' : `Covers the ${exam.lessons.length} recorded lessons`
    rows.push({
      key: 'exam',
      label: keepTogether(formatDuration(exam.minutes)),
      title: CALCULUS_EXAM_TITLE,
      facts: [covers, questionsLine(exam)],
      status: running ? resumeLabel(running) : bestLine(examBest(progress, course)),
      href: paths.exam(course.id),
    })
  }

  return rows
}
