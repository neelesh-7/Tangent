import { useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { REGION_LINE } from '../../config'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { useProgress } from '../../lib/progress/store'
import type { ProgressState } from '../../lib/progress/types'
import { lessonIdOf, lessonRoom } from '../home/ringLesson'
import { SectionTitle } from '../home/SectionTitle'
import { STAGE_PRESETS, useFocusLesson, useStageSection, type LessonRoom } from '../stage'
import { Row, RowList } from '../ui/Rows'
import { unitFacts } from '../home/unitFacts'
import { formatMinutes, lessonCounts, lessonNumber, lessonState, paths, safeLessonStatus, strandUnits, unitLabel } from './courseHelpers'
import { LessonStatusIcon } from './LessonStatusIcon'
import '../home/home.css'

/**
 * The course's three strands, by the class's unit numbers; each names only its published units,
 * and a strand with none (C, the vectors units) shows no label at all.
 */
const STRANDS = [
  { letter: 'A', title: 'Rate of Change', from: 1, to: 1 },
  { letter: 'B', title: 'Derivatives and Their Applications', from: 2, to: 5.5 },
  { letter: 'C', title: 'Geometry and Algebra of Vectors', from: 6, to: 9 },
]

/**
 * The units of the course as imdday "lineup" rows (docs/REDESIGN.md section 6): a huge title, the
 * curriculum note, then one row per unit (its number, its title linking to the unit page, lesson
 * count, minutes and status). Hovering a unit with a mouse, or moving keyboard focus into it,
 * slides its lessons down under it; its arrow button does the same for touch and keyboard, and
 * Escape closes it. Each lesson links to its page; focusing or hovering one brings its card forward
 * on the 3D ring, and the ring shows a unit's covers once its row scrolls in. The one coming-soon
 * line ends the list.
 *
 * The Units page shows it with the page heading (h1); the home page as a section (h2).
 */
export function UnitsOverview({ course, headingLevel = 2 }: { course: Course; headingLevel?: 1 | 2 }) {
  const progress = useProgress()
  const counts = lessonCounts(course)
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLElement>(null)
  useStageSection(sectionRef, STAGE_PRESETS.units)
  useStaggerIn(listRef, { deps: [course.units.length] })
  const SubHeading = headingLevel === 1 ? 'h2' : 'h3'

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-ring-text tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(2rem+3vw)]">
      <SectionTitle id={titleId} as={headingLevel === 1 ? 'h1' : 'h2'}>
        Units
      </SectionTitle>

      <div className="mt-[calc(1.5rem+2vw)] md:grid-row-cols md:items-start">
        <p className="text-body text-ink md:pt-1">
          <span className="whitespace-nowrap">{course.units.length} units ·</span> <span className="whitespace-nowrap">{counts.total} lessons</span>
        </p>
        <div className="mt-4 min-w-0 max-w-[46rem] md:col-span-2 md:mt-0">
          <p className="text-sm font-medium uppercase tracking-[0.12em] text-ink">Ontario curriculum</p>
          <SubHeading className="mt-2 text-medium text-ink">Built for the Ontario curriculum, in the order your school teaches it.</SubHeading>
          <p className="mt-4 text-body text-ink">
            Lessons cover the Ontario Grade 12 Calculus and Vectors expectations and follow the class’s own unit order,
            so what you watch tonight matches what you saw in class today.
          </p>
          <ul className="mt-6 border-t border-line">
            {STRANDS.map((s) => {
              // a strand with no published unit yet has no label (and no empty slot): its title fills the row
              const units = strandUnits(course, s.from, s.to)
              return (
                <li key={s.letter} className="flex min-h-11 items-baseline gap-3 border-b border-line py-2.5">
                  <span className="w-6 shrink-0 font-medium text-ink">{s.letter}</span>
                  <span className="min-w-0 flex-1 text-ink">{s.title}</span>
                  {units ? <span className="shrink-0 text-ink">{units}</span> : null}
                </li>
              )
            })}
          </ul>
          <p className="mt-4 font-medium text-ink">{REGION_LINE}</p>
        </div>
      </div>

      <RowList ref={listRef} className="mt-[calc(2.5rem+3vw)]">
        {course.units.map((unit) => (
          <UnitRow key={unit.id} course={course} unit={unit} progress={progress} titleAs={SubHeading} />
        ))}
        {(course.comingSoon ?? []).map((soon) => (
          <Row key={soon.title} titleAs="p" title={`Coming soon: ${soon.title}`} titleClassName="text-medium text-ink" />
        ))}
      </RowList>
    </section>
  )
}

function UnitRow({ course, unit, progress, titleAs }: { course: Course; unit: Unit; progress: ProgressState; titleAs: 'h2' | 'h3' }) {
  const rowRef = useRef<HTMLElement>(null)
  // the ring turns to this unit's covers once the row scrolls in
  useStageSection(rowRef, { ...STAGE_PRESETS.unit, set: { unit: unit.id } })
  const label = unitLabel(unit)
  return (
    <Row
      ref={rowRef}
      label={label}
      title={
        <>
          <span className="sr-only">{label}: </span>
          {unit.title}
        </>
      }
      titleAs={titleAs}
      titleClassName="text-medium text-ink md:text-huge"
      to={paths.unit(course, unit)}
      meta={unitFacts(progress, unit)}
      metaClassName="text-ink"
      panel={unit.lessons.map((lesson) => (
        <LessonItem key={lesson.id} course={course} unit={unit} lesson={lesson} progress={progress} />
      ))}
      panelAs="ol"
      panelLabel={`Lessons in ${label}: ${unit.title}`}
      panelClassName="tg-unit-lessons"
      expandOnHover
      expandOnFocus
    />
  )
}

/**
 * One lesson under an open unit: "1.3", title, minutes, status. The title is the link and its
 * click area covers the whole row; coming-soon lessons are not links.
 *
 * Focusing the link, or resting a mouse on the row, brings the lesson's card forward on the ring,
 * into the empty space between the list's longest title and its minutes (lessonRoom), so it covers
 * none of the list; where that space is too small (narrow screens) the card stays in the ring. A
 * mouse hover focuses the link (with no focus ring, and only when nothing else has focus) so the
 * card sits level with it. Leaving the row lets go of that focus and sends the card back, unless
 * another lesson link still has keyboard focus: then that lesson's card comes forward again.
 */
function LessonItem({ course, unit, lesson, progress }: { course: Course; unit: Unit; lesson: Lesson; progress: ProgressState }) {
  const focusLesson = useFocusLesson()
  const hoverFocus = useRef(false)
  const ready = lesson.status === 'ready'
  const status = safeLessonStatus(progress, lesson)
  const state = lessonState(lesson, status)
  const minutes = ready ? (lesson.video ? formatMinutes(lesson.video.durationSec) : null) : 'Video coming soon'
  return (
    <li className="relative grid-row-cols min-h-12 items-center py-2.5">
      <span className="text-body tabular-nums text-ink">{lessonNumber(unit, lesson)}</span>
      <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        {ready ? (
          <Link
            to={paths.lesson(course, unit, lesson)}
            data-lesson-id={lesson.id}
            data-lesson-title=""
            className="rounded-sm font-medium text-ink underline-offset-[0.15em] after:absolute after:inset-0 after:content-[''] hover:underline"
            onFocus={(e) => focusLesson(lesson.id, roomOf(e.currentTarget))}
            onBlur={() => {
              hoverFocus.current = false
              focusLesson(null)
            }}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return
              const active = document.activeElement
              if (!active || active === document.body) {
                hoverFocus.current = true
                e.currentTarget.focus({ preventScroll: true, focusVisible: false })
              }
              focusLesson(lesson.id, roomOf(e.currentTarget))
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return
              if (hoverFocus.current && document.activeElement === e.currentTarget) e.currentTarget.blur()
              // a lesson link with keyboard focus keeps its card forward
              else {
                const active = document.activeElement
                const id = lessonIdOf(active, e.currentTarget)
                focusLesson(id, id && active ? roomOf(active) : null)
              }
            }}
          >
            {lesson.title}
          </Link>
        ) : (
          <span data-lesson-title="" className="text-ink">
            {lesson.title}
          </span>
        )}
        <span data-lesson-meta="" className="shrink-0 text-sm text-ink">
          {minutes}
        </span>
      </span>
      <LessonStatusIcon state={state} status={status} size={28} />
    </li>
  )
}

/** The room beside `link`'s lesson list, measured each time the ring places the card. */
function roomOf(link: Element): LessonRoom {
  return () => lessonRoom(link)
}
