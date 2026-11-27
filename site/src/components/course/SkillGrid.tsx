import { useRef, useState } from 'react'
import { getSkill } from '../../content'
import type { Course, Lesson, Unit } from '../../content/types'
import type { NextStep } from '../../lib/nextStep'
import { skillLevel } from '../../lib/progress/selectors'
import type { MasteryLevel, ProgressState } from '../../lib/progress/types'
import { LEVEL_LABEL, LEVEL_SWATCH } from '../progress/masteryLevels'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { Dialog } from '../ui/Dialog'
import { ArrowRightIcon, PencilIcon, PlayIcon, StarIcon } from '../ui/Icon'
import { assessmentMeta, unitTestBest, unitTestInfo, levelLabel } from './assessmentInfo'
import { MasteryLegend } from './CourseHeader'
import { isComingLater, lessonNumber, paths, unitLabel } from './courseHelpers'

const PROFICIENT = new Set<MasteryLevel>(['proficient', 'mastered'])

/**
 * The Up next lesson or test: a 2 px white ring drawn with a box shadow, flush with the button
 * (5.6:1 on the grey panel, more on graphite). It is not an outline, so the focus ring (the
 * global 2 px white outline) still shows on top: pushed 4 px out, it leaves a 2 px gap, a second
 * ring outside the first, so a focused Up next button never looks the same as a resting one.
 * Forced colours (Windows High Contrast) drop box shadows, so there the marker is a 2 px outline
 * in the system colour instead: flush at rest, pushed 4 px out by keyboard focus.
 */
const UP_NEXT_RING = 'ring-2 ring-brand-500 focus-visible:outline-offset-4 forced-colors:outline-2 forced-colors:outline-solid'

export interface SkillGridProps {
  course: Course
  progress: ProgressState
  /** default: every unit of the course */
  units?: Unit[]
  /** highlights the unit / lesson the learner should do next */
  upNext?: NextStep | null
  /** show unit titles next to "Unit 2" (wide layouts) */
  showTitles?: boolean
  className?: string
}

type Open = { kind: 'lesson'; unit: Unit; lesson: Lesson; skillId?: string } | { kind: 'test'; unit: Unit } | null

/**
 * Khan-style overview: one square per skill of every ready lesson, grouped by
 * lesson, one row per unit, with a star for the unit test. Each lesson group
 * is one 44 px button that opens a sheet listing its skills (with "Practice
 * this skill" links), so touch targets stay large on phones.
 */
export function SkillGrid({ course, progress, units = course.units, upNext, showTitles = true, className }: SkillGridProps) {
  const [open, setOpen] = useState<Open>(null)
  // one unit (the unit page): no unit label column, the page header already names it
  const single = units.length === 1

  return (
    <div className={className}>
      <ul className="divide-y divide-line" aria-label="Skills by unit">
        {units.map((unit) => {
          const ready = unit.lessons.filter((l) => l.status === 'ready')
          const soon = unit.lessons.length - ready.length
          const isNext = upNext?.unitId === unit.id
          return (
            <li key={unit.id} className={cx('relative first:pt-0 last:pb-0', ready.length > 0 ? 'py-2' : 'py-1', isNext && 'z-0')}>
              {isNext && !single ? <span aria-hidden="true" className="absolute -inset-x-3 inset-y-0.5 -z-10 rounded-xl bg-brand-50 sm:-inset-x-4" /> : null}
              <div className={cx('grid items-start', single ? 'grid-cols-1' : 'grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-x-4')}>
                <div className={cx('flex items-center gap-2', ready.length > 0 ? 'min-h-11' : 'min-h-9', single && 'sr-only')}>
                  <span className={cx('shrink-0 text-sm font-bold', ready.length > 0 ? 'text-ink' : 'text-muted')}>{unitLabel(unit)}</span>
                  {showTitles ? <span className="hidden min-w-0 truncate text-xs text-muted sm:block">{unit.title}</span> : null}
                </div>
                <div className="min-w-0">
                  {isNext && !single ? (
                    <p className="pt-1 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-brand-ink">Up next for you</p>
                  ) : null}
                  {ready.length > 0 ? (
                    <ul className="flex flex-wrap items-center gap-x-2.5" aria-label={`${unitLabel(unit)} lessons`}>
                      {ready.map((lesson) => (
                        <li key={lesson.id}>
                          <LessonSquares
                            unit={unit}
                            lesson={lesson}
                            progress={progress}
                            highlighted={upNext?.lessonId === lesson.id}
                            onOpen={(skillId) => setOpen({ kind: 'lesson', unit, lesson, skillId })}
                          />
                        </li>
                      ))}
                      <li>
                        <TestStar unit={unit} progress={progress} highlighted={isNext && upNext?.kind === 'unit-test'} onOpen={() => setOpen({ kind: 'test', unit })} />
                      </li>
                      {soon > 0 ? (
                        <li className="flex min-h-11 items-center text-xs text-muted">
                          +{soon} {soon === 1 ? 'lesson' : 'lessons'} coming soon
                        </li>
                      ) : null}
                    </ul>
                  ) : (
                    <p className="flex min-h-9 items-center text-sm text-muted">
                      {isComingLater(unit) ? 'Coming later' : `${soon} ${soon === 1 ? 'lesson' : 'lessons'} coming soon`}
                    </p>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {open?.kind === 'lesson' ? (
        <LessonSkillsSheet course={course} unit={open.unit} lesson={open.lesson} skillId={open.skillId} progress={progress} onClose={() => setOpen(null)} />
      ) : null}
      {open?.kind === 'test' ? <UnitTestSheet unit={open.unit} progress={progress} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}

function LessonSquares({
  unit,
  lesson,
  progress,
  highlighted,
  onOpen,
}: {
  unit: Unit
  lesson: Lesson
  progress: ProgressState
  highlighted: boolean
  onOpen: (skillId?: string) => void
}) {
  const levels = lesson.skills.map((id) => skillLevel(progress, id))
  const proficient = levels.filter((l) => PROFICIENT.has(l)).length
  const label = `Lesson ${lessonNumber(unit, lesson)}, ${lesson.title}: ${proficient} of ${levels.length} skills Proficient or higher`
  return (
    <button
      type="button"
      aria-label={label}
      title={`Lesson ${lessonNumber(unit, lesson)} · ${lesson.title}`}
      aria-haspopup="dialog"
      onClick={(e) => {
        const sq = (e.target as HTMLElement).closest<HTMLElement>('[data-skill]')
        onOpen(sq?.dataset.skill)
      }}
      className={cx(
        '-mx-1 inline-flex min-h-11 min-w-11 flex-wrap items-center justify-center gap-1 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-2',
        highlighted && UP_NEXT_RING,
      )}
    >
      {lesson.skills.map((id, i) => (
        <span key={id} data-skill={id} aria-hidden="true" className={cx('inline-block size-4 shrink-0 rounded-[4px] sm:size-3.5 sm:rounded-[3px]', LEVEL_SWATCH[levels[i]])} />
      ))}
    </button>
  )
}

function TestStar({ unit, progress, highlighted, onOpen }: { unit: Unit; progress: ProgressState; highlighted: boolean; onOpen: () => void }) {
  const best = unitTestBest(progress, unit)
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`${unitLabel(unit)} test${best ? `, best ${levelLabel(best)}` : ''}`}
      title={`${unitLabel(unit)} test`}
      onClick={onOpen}
      className={cx(
        'grid size-11 place-items-center rounded-lg transition-colors hover:bg-surface-2',
        best ? 'text-accent-ink' : 'text-faint hover:text-ink',
        highlighted && UP_NEXT_RING,
      )}
    >
      <StarIcon size={18} fill={best ? 'currentColor' : 'none'} />
    </button>
  )
}

function LessonSkillsSheet({
  course,
  unit,
  lesson,
  skillId,
  progress,
  onClose,
}: {
  course: Course
  unit: Unit
  lesson: Lesson
  skillId?: string
  progress: ProgressState
  onClose: () => void
}) {
  const focusRef = useRef<HTMLAnchorElement>(null)
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={`Lesson ${lessonNumber(unit, lesson)} · ${lesson.title}`}
      description={`${unitLabel(unit)}: ${unit.title}`}
      initialFocusRef={skillId ? focusRef : undefined}
      footer={
        <>
          <Button to={paths.practice(lesson.id)} variant="secondary" leading={<PencilIcon size={16} />}>
            Practice set
          </Button>
          <Button to={paths.lesson(course, unit, lesson)} variant="secondary" leading={<PlayIcon size={15} />}>
            Watch the lesson
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">Practice one skill with 4 questions, or do the full practice set.</p>
      <ul className="mt-3 divide-y divide-line rounded-card border border-line">
        {lesson.skills.map((id) => {
          const level = skillLevel(progress, id)
          const title = getSkill(id)?.title ?? id
          const current = id === skillId
          return (
            <li key={id} className={cx('flex items-center gap-3 px-3 py-2.5', current && 'bg-brand-50')}>
              <span aria-hidden="true" className={cx('inline-block size-4 shrink-0 rounded-[4px]', LEVEL_SWATCH[level])} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug text-ink">{title}</span>
                <span className="block text-xs text-muted">{LEVEL_LABEL[level]}</span>
              </span>
              <Button
                ref={current ? focusRef : undefined}
                to={paths.skillPractice(lesson.id, id)}
                size="sm"
                variant="ghost"
                aria-label={`Practice this skill: ${title} (4 questions). Now ${LEVEL_LABEL[level]}.`}
                trailing={<ArrowRightIcon size={15} />}
                className="min-h-11"
              >
                Practice
              </Button>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}

function UnitTestSheet({ unit, progress, onClose }: { unit: Unit; progress: ProgressState; onClose: () => void }) {
  const info = unitTestInfo(unit)
  const best = unitTestBest(progress, unit)
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={`${unitLabel(unit)} test`}
      description={`${assessmentMeta(info, { marks: true })} · timed`}
      footer={
        <>
          <Button to={paths.unitTest(unit.id, true)} variant="ghost">
            Untimed practice version
          </Button>
          <Button to={paths.unitTest(unit.id)}>{best ? 'Retake' : 'Start'}</Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-muted">
        At least one question on every skill in this unit’s recorded lessons, timed like a real test. Marks and solutions appear when you hand it in.
      </p>
      {best ? (
        <p className="mt-3 text-sm text-ink">
          Best so far: <strong>{levelLabel(best)}</strong>
        </p>
      ) : null}
    </Dialog>
  )
}

/** Mastery key plus the star = unit test marker. */
export function SkillGridLegend({ className }: { className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-2', className)}>
      <MasteryLegend />
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
        <StarIcon size={14} />
        Unit test
      </span>
    </div>
  )
}
