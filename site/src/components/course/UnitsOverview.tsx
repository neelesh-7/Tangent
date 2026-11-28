import { useId, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { REGION_LINE } from '../../config'
import type { Course, Lesson, Unit } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import { useProgress } from '../../lib/progress/store'
import type { ProgressState } from '../../lib/progress/types'
import { useActiveLesson } from '../home/activeLesson'
import { SectionTitle } from '../home/SectionTitle'
import { unitFacts } from '../home/unitFacts'
import { STAGE_PRESETS, UNITS_SECTION, useStageSection, useStageSectionHolds } from '../stage'
import { formatMinutes, lessonCounts, lessonNumber, lessonState, paths, safeLessonStatus, strandUnits, unitLabel } from './courseHelpers'
import { LessonStatusIcon } from './LessonStatusIcon'
import '../home/home.css'
import '../home/units.css'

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
 * The units of the course (docs/REDESIGN.md sections 5 and 6), like imdday's "Getting there": the
 * text in the left column (about half the width from 768 px), the 3D ring's covers on the right as
 * a long tilted array grouped by unit (the ring morphs into it as the section scrolls in). The text:
 * the title, the curriculum note and strands, then each unit (its number, its title linking to
 * the unit page, lesson count, minutes and status) with its published lessons as compact rows
 * (number, title linking to the lesson, minutes, status). Each unit's block is held below the header
 * while its lessons take turns as the page scrolls, a stretch of scroll each (units.css
 * .tg-unit-track), then moves on for the next unit. The card under the mouse in the array (once it
 * moves), else the row under the mouse, else the one with keyboard focus, else the scroll's, is
 * active while this section holds the ring by itself: marked in the list and opened in the array,
 * which slides a row's card to the middle (useActiveLesson), with its play overlay on the card (a
 * click on it opens the lesson; the rows stay the links for the keyboard and screen readers); it
 * closes as soon as the next section starts to blend in. The one coming-soon line ends the list. On
 * phones the text fills the screen and the array is a dimmed band behind it.
 *
 * The title and every line of text keep to the text column, so the mouse can open the array's
 * covers right beside them (the ring is picked only where it shows through the page).
 *
 * The Units page shows it with the page heading (h1); the home page as a section (h2).
 */
export function UnitsOverview({ course, headingLevel = 2 }: { course: Course; headingLevel?: 1 | 2 }) {
  const progress = useProgress()
  const counts = lessonCounts(course)
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  // the array blends in over a longer scroll, so the cards turn calmly into it (UNITS_SECTION)
  useStageSection(sectionRef, STAGE_PRESETS.array, UNITS_SECTION)
  useStaggerIn(listRef, { deps: [course.units.length] })
  // a row's card opens only while this section holds the ring by itself (not while the next blends in)
  const holds = useStageSectionHolds(sectionRef)
  const active = useActiveLesson(listRef, holds)
  const SubHeading = headingLevel === 1 ? 'h2' : 'h3'

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-ring-text tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(2rem+3vw+8svh)]">
      <SectionTitle id={titleId} as={headingLevel === 1 ? 'h1' : 'h2'} className="tg-units-column">
        Units
      </SectionTitle>

      <div className="tg-units-column mt-[calc(1.5rem+2vw)]">
        <p className="text-body text-ink">
          <span className="whitespace-nowrap">{course.units.length} units ·</span> <span className="whitespace-nowrap">{counts.total} lessons</span>
        </p>
        <div className="mt-6">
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

        <ol ref={listRef} className="mt-[calc(2.5rem+3vw)] border-t border-line">
          {course.units.map((unit) => (
            <UnitBlock key={unit.id} course={course} unit={unit} progress={progress} titleAs={SubHeading} active={active} />
          ))}
          {(course.comingSoon ?? []).map((soon) => (
            <li key={soon.title} className="border-b border-line py-row-pad">
              <p className="text-medium text-ink">{`Coming soon: ${soon.title}`}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/**
 * One unit: its track (a stretch of scroll per published lesson, units.css) and in it the block that
 * is held below the header meanwhile: the unit's number, title, facts and lesson rows.
 */
function UnitBlock({ course, unit, progress, titleAs: Title, active }: { course: Course; unit: Unit; progress: ProgressState; titleAs: 'h2' | 'h3'; active: string | null }) {
  const label = unitLabel(unit)
  const turns = unit.lessons.filter((l) => l.status === 'ready').length
  return (
    <li className="tg-unit-track" data-unit-track="" style={{ '--tg-lessons': turns } as CSSProperties}>
      <div className="tg-unit-block border-b border-line py-row-pad" data-unit-block="">
        <p className="text-sm font-medium uppercase tracking-[0.12em] text-ink">{label}</p>
        <Title className="mt-1.5 text-medium text-ink">
          <Link to={paths.unit(course, unit)} className="tg-unit-title-link rounded-sm underline-offset-[0.12em] hover:underline">
            <span className="sr-only">{label}: </span>
            {unit.title}
          </Link>
        </Title>
        <p className="mt-2 text-body text-ink">{unitFacts(progress, unit)}</p>
        <ol className="mt-3" aria-label={`Lessons in ${label}: ${unit.title}`}>
          {unit.lessons.map((lesson) => (
            <LessonLine key={lesson.id} course={course} unit={unit} lesson={lesson} progress={progress} active={active === lesson.id} />
          ))}
        </ol>
      </div>
      <div className="tg-unit-dwell" aria-hidden="true" />
    </li>
  )
}

/**
 * One lesson of a unit: "1.3", the title (the link, whose click area covers the row), minutes and
 * status. A coming-soon lesson is not a link and has no card on the ring. The active row carries a
 * bar at its left and a lighter tint, so it is marked by shape as well as shade.
 */
function LessonLine({ course, unit, lesson, progress, active }: { course: Course; unit: Unit; lesson: Lesson; progress: ProgressState; active: boolean }) {
  const ready = lesson.status === 'ready'
  const status = safeLessonStatus(progress, lesson)
  const state = lessonState(lesson, status)
  const minutes = ready ? (lesson.video ? formatMinutes(lesson.video.durationSec) : null) : 'Video coming soon'
  return (
    <li data-lesson-row={ready ? lesson.id : undefined} data-active={active ? '' : undefined} className="tg-lesson-line">
      <span className="tabular-nums text-ink">{lessonNumber(unit, lesson)}</span>
      {ready ? (
        <Link
          to={paths.lesson(course, unit, lesson)}
          data-lesson-id={lesson.id}
          className="tg-lesson-line-link min-w-0 rounded-sm font-medium text-ink underline-offset-[0.15em] hover:underline"
        >
          {lesson.title}
        </Link>
      ) : (
        <span className="min-w-0 text-ink">
          {lesson.title}
        </span>
      )}
      <span className="flex items-center gap-2.5">
        <span className="text-sm whitespace-nowrap text-ink">
          {minutes}
        </span>
        <LessonStatusIcon state={state} status={status} size={22} />
      </span>
    </li>
  )
}
