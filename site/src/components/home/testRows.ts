/**
 * The home page's "Tests and exam" rows (imdday's timetable): one per unit test, then the course
 * exam and the mastery challenge, each with its facts and, where this browser knows them, the
 * learner's best result, a test left running, or whether the challenge is unlocked. Pure (apart
 * from reading a running test from storage), so the rows and their links can be tested.
 */
import type { Course } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { assessmentKeys, resumeLabel, runningAssessment } from '../assessment/storage'
import {
  CHALLENGE_QUESTIONS,
  challengeInfo,
  challengeMinutesLabel,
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
import { CHALLENGE_MIN_FAMILIAR, CHALLENGE_MIN_PROFICIENT } from '../../lib/progress/selectors'

export interface TestRow {
  key: string
  /** the left column: how long it takes ("35 min"), kept from breaking inside a number and its unit */
  label: string
  title: string
  /** lines of facts under or beside the title */
  facts: string[]
  /** the learner's state: best result, a test to resume, locked or done today; null when there is nothing to say */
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

const LOCKED_TEST = 'Unlocks when lessons are recorded.'

export function testRows(course: Course, progress: ProgressState, now: number = Date.now()): TestRow[] {
  const rows: TestRow[] = []

  for (const unit of course.units) {
    const info = unitTestInfo(unit)
    const title = `${unitLabel(unit)} test`
    if (info.questions === 0) {
      rows.push({ key: unit.id, label: '', title, facts: [unit.title], status: LOCKED_TEST, href: null })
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
    rows.push({ key: 'exam', label: '', title: 'Course exam', facts: [], status: LOCKED_TEST, href: null })
  } else {
    const running = runningAssessment(assessmentKeys.exam(course.id), progress, now)
    const covers = exam.lessons.length === 1 ? 'Covers the 1 recorded lesson' : `Covers the ${exam.lessons.length} recorded lessons`
    rows.push({
      key: 'exam',
      label: keepTogether(formatDuration(exam.minutes)),
      title: 'Course exam',
      facts: [covers, questionsLine(exam)],
      status: running ? resumeLabel(running) : bestLine(examBest(progress, course)),
      href: paths.exam(course.id),
    })
  }

  const challenge = challengeInfo(progress, course, now)
  const minutes = challengeMinutesLabel(progress, course, now)
  rows.push({
    key: 'challenge',
    label: challenge.unlocked && minutes !== 'untimed' ? keepTogether(minutes) : '',
    title: 'Mastery challenge',
    facts: [`${CHALLENGE_QUESTIONS} questions on 3 skills you’ve already practised`, 'untimed'],
    status: !challenge.unlocked
      ? `Locked: unlocks when ${CHALLENGE_MIN_FAMILIAR} skills are Familiar and ${CHALLENGE_MIN_PROFICIENT} is Proficient`
      : challenge.doneToday
        ? 'Done today. Another one is ready whenever you are.'
        : 'Unlocked',
    href: challenge.unlocked ? paths.challenge(course.id) : null,
  })

  return rows
}
