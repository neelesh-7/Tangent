import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CourseHeader, MasteryLegend } from '../components/course/CourseHeader'
import { unitSectionId, unitOf } from '../components/course/courseHelpers'
import { UnitChips, UnitSidebar } from '../components/course/UnitNav'
import { UnitSection } from '../components/course/UnitSection'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { DEFAULT_COURSE_SLUG } from '../config'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ClockIcon } from '../components/ui/Icon'
import { useMediaQuery, usePrefersReducedMotion } from '../components/ui/useMediaQuery'
import { getCourse } from '../content'
import type { Course, Unit } from '../content/types'
import { continueLesson } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'

export default function CoursePage() {
  const { courseSlug = '', unitSlug } = useParams()
  const course = getCourse(courseSlug)
  const unit = unitSlug ? course?.units.find((u) => u.slug === unitSlug) : undefined

  if (!course || (unitSlug && !unit)) {
    return <NotFoundView title="We couldn’t find that course." message="It may have moved, or the link is missing a piece. All our courses are listed on the courses page." />
  }
  if (course.status !== 'ready' || course.units.length === 0) return <ComingSoonCourse course={course} />
  return <CourseOutline key={course.id} course={course} focusUnit={unit} />
}

function CourseOutline({ course, focusUnit }: { course: Course; focusUnit?: Unit }) {
  const progress = useProgress()
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)
  const reducedMotion = usePrefersReducedMotion()
  useDocumentTitle(focusUnit ? `Unit ${focusUnit.number}: ${focusUnit.title} — ${course.title}` : `${course.title}${course.code ? ` (${course.code})` : ''}`)

  // Phones: which units are expanded. Start with the linked unit, else where the learner left off, else unit 1.
  const [openUnits, setOpenUnits] = useState<Set<string>>(() => {
    const next = continueLesson(progress, course)
    const start = focusUnit ?? (next ? unitOf(course, next.id) : undefined) ?? course.units[0]
    return new Set(start ? [start.id] : [])
  })
  const [activeUnitId, setActiveUnitId] = useState<string | null>(focusUnit?.id ?? course.units[0]?.id ?? null)
  const firstScroll = useRef(true)

  // A new /course/:courseSlug/:unitSlug (link, back/forward) opens and highlights that unit.
  const [seenFocus, setSeenFocus] = useState(focusUnit)
  if (focusUnit !== seenFocus) {
    setSeenFocus(focusUnit)
    if (focusUnit) {
      setOpenUnits((prev) => (prev.has(focusUnit.id) ? prev : new Set(prev).add(focusUnit.id)))
      setActiveUnitId(focusUnit.id)
    }
  }

  const scrollToUnit = useCallback(
    (unit: Unit, smooth: boolean) => {
      // let the accordion open before measuring
      requestAnimationFrame(() => {
        document.getElementById(unitSectionId(unit))?.scrollIntoView({
          behavior: smooth && !reducedMotion ? 'smooth' : 'auto',
          block: 'start',
        })
      })
    },
    [reducedMotion],
  )

  const selectUnit = (unit: Unit) => {
    setOpenUnits((prev) => new Set(prev).add(unit.id))
    setActiveUnitId(unit.id)
    scrollToUnit(unit, true)
  }

  // …and scrolls to it (instantly on first load, smoothly afterwards).
  useEffect(() => {
    if (focusUnit) scrollToUnit(focusUnit, !firstScroll.current)
    firstScroll.current = false
  }, [focusUnit, scrollToUnit])

  // Scroll-spy: highlight the unit currently in view.
  useEffect(() => {
    const sections = course.units
      .map((u) => document.getElementById(unitSectionId(u)))
      .filter((el): el is HTMLElement => el !== null)
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        const id = visible[0]?.target.getAttribute('data-unit-id')
        if (id) setActiveUnitId(id)
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    sections.forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [course, isDesktop])

  const toggle = (unit: Unit) =>
    setOpenUnits((prev) => {
      const next = new Set(prev)
      if (next.has(unit.id)) next.delete(unit.id)
      else next.add(unit.id)
      return next
    })

  return (
    <Container size="wide" className="pb-6 pt-5 sm:pt-8">
      <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
        {isDesktop ? (
          <aside className="hidden lg:block">
            <UnitSidebar course={course} progress={progress} activeUnitId={activeUnitId} onSelect={selectUnit} />
          </aside>
        ) : null}

        <div className="min-w-0">
          <div className="animate-rise">
            <CourseHeader course={course} progress={progress} />
          </div>

          {isDesktop ? null : <UnitChips className="mt-5" course={course} activeUnitId={activeUnitId} onSelect={selectUnit} />}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">Course outline</h2>
            <MasteryLegend />
          </div>

          <div className={isDesktop ? 'mt-6 space-y-14' : 'mt-4 space-y-3'}>
            {course.units.map((unit) => (
              <UnitSection
                key={unit.id}
                course={course}
                unit={unit}
                progress={progress}
                collapsible={!isDesktop}
                open={openUnits.has(unit.id)}
                onToggle={() => toggle(unit)}
              />
            ))}
          </div>
        </div>
      </div>
    </Container>
  )
}

function ComingSoonCourse({ course }: { course: Course }) {
  useDocumentTitle(`${course.title} — coming soon`)
  return (
    <Container size="narrow" className="py-12 sm:py-16">
      <p className="text-sm font-semibold text-muted">
        {course.code ? `${course.code} · ` : ''}
        {course.level}
      </p>
      <h1 className="mt-2 text-4xl font-extrabold text-ink sm:text-5xl">{course.title}</h1>
      <p className="mt-3 text-lg text-muted">{course.summary}</p>
      <EmptyState
        className="mt-10"
        icon={<ClockIcon size={24} />}
        title="This course is coming soon"
        actions={
          <>
            <Button to="/courses" variant="secondary">
              See all courses
            </Button>
            <Button to={`/course/${DEFAULT_COURSE_SLUG}`}>Try Calculus &amp; Vectors</Button>
          </>
        }
      >
        We’re recording the lessons now. Your progress in other courses is saved in this browser, so nothing is lost while
        you wait.
      </EmptyState>
    </Container>
  )
}
