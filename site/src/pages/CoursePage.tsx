import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ChallengeCard, ExamCard } from '../components/course/AssessmentCards'
import { CourseHeader } from '../components/course/CourseHeader'
import { unitOf, unitSectionId } from '../components/course/courseHelpers'
import { EXTENSION_HINT } from '../components/course/LessonRow'
import { SkillGrid, SkillGridLegend } from '../components/course/SkillGrid'
import { UnitSidebar } from '../components/course/UnitNav'
import { UnitSection } from '../components/course/UnitSection'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ClockIcon } from '../components/ui/Icon'
import { useMediaQuery, usePrefersReducedMotion } from '../components/ui/useMediaQuery'
import { DEFAULT_COURSE_SLUG } from '../config'
import { getCourse } from '../content'
import type { Course, Unit } from '../content/types'
import { nextStep } from '../lib/nextStep'
import { useProgress } from '../lib/progress/store'

export default function CoursePage() {
  const { courseSlug = '' } = useParams()
  const course = getCourse(courseSlug)

  if (!course) {
    return <NotFoundView title="We couldn’t find that course." message="It may have moved, or the link is missing a piece. All our courses are listed on the courses page." />
  }
  if (course.status !== 'ready' || course.units.length === 0) return <ComingSoonCourse course={course} />
  return <CourseOverview key={course.id} course={course} />
}

function CourseOverview({ course }: { course: Course }) {
  const progress = useProgress()
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)
  const reducedMotion = usePrefersReducedMotion()
  useDocumentTitle(`${course.title}${course.code ? ` (${course.code})` : ''}`)

  const step = useMemo(() => nextStep(progress, course), [progress, course])

  // A #unit-… hash on arrival (sidebar link, shared link) opens and shows that unit.
  const [hashUnit] = useState(() => course.units.find((u) => unitSectionId(u) === decodeURIComponent(location.hash.slice(1))))

  // Phones: which units are expanded. Start with the linked unit, the Up next unit, or the first unit with recorded lessons.
  const [openUnits, setOpenUnits] = useState<Set<string>>(() => {
    const fromStep = step?.unitId ?? (step?.lessonId ? unitOf(course, step.lessonId)?.id : undefined)
    const first = course.units.find((u) => u.lessons.some((l) => l.status === 'ready')) ?? course.units[0]
    const start = fromStep ?? first?.id
    return new Set([start, hashUnit?.id].filter((x): x is string => Boolean(x)))
  })
  const [activeUnitId, setActiveUnitId] = useState<string | null>(hashUnit?.id ?? course.units[0]?.id ?? null)

  const scrollToUnit = useCallback(
    (unit: Unit) => {
      // let the accordion open before measuring
      requestAnimationFrame(() => {
        document.getElementById(unitSectionId(unit))?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
      })
    },
    [reducedMotion],
  )

  const selectUnit = (unit: Unit) => {
    setOpenUnits((prev) => new Set(prev).add(unit.id))
    setActiveUnitId(unit.id)
    scrollToUnit(unit)
    history.replaceState(history.state, '', `#${unitSectionId(unit)}`)
  }

  useEffect(() => {
    if (hashUnit) requestAnimationFrame(() => document.getElementById(unitSectionId(hashUnit))?.scrollIntoView({ block: 'start' }))
  }, [hashUnit])

  // Scroll-spy: highlight the unit currently in view (desktop sidebar).
  useEffect(() => {
    if (!isDesktop) return
    const sections = course.units.map((u) => document.getElementById(unitSectionId(u))).filter((el): el is HTMLElement => el !== null)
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

  const hasExtension = course.units.some((u) => u.lessons.some((l) => l.extension))

  return (
    <Container size="wide" className="pb-6 pt-5 sm:pt-8">
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
        {isDesktop ? (
          <aside className="hidden lg:block">
            <UnitSidebar course={course} progress={progress} activeUnitId={activeUnitId} onSelect={selectUnit} />
          </aside>
        ) : null}

        <div className="min-w-0">
          <div className="animate-rise">
            <CourseHeader course={course} progress={progress} step={step} />
          </div>

          <section aria-labelledby="skills-heading" className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:mt-8 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="skills-heading" className="text-xl font-extrabold text-ink">
                Course skills
              </h2>
              <p className="text-xs text-muted">One square per skill. Select a lesson’s squares to practise a skill.</p>
            </div>
            <SkillGrid course={course} progress={progress} upNext={step} className="mt-4" />
            <SkillGridLegend className="mt-4 border-t border-line pt-3" />
          </section>

          <ChallengeCard course={course} progress={progress} className="mt-4" />

          <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-2xl font-extrabold text-ink">Course outline</h2>
            {hasExtension ? (
              <p className="text-xs text-muted">
                <span className="font-semibold text-ink">Extension</span>: {EXTENSION_HINT.charAt(0).toLowerCase() + EXTENSION_HINT.slice(1)}.
              </p>
            ) : null}
          </div>

          <div className={isDesktop ? 'mt-6 space-y-12' : 'mt-4 space-y-3'}>
            {course.units.map((unit) => (
              <UnitSection
                key={unit.id}
                course={course}
                unit={unit}
                progress={progress}
                collapsible={!isDesktop}
                open={openUnits.has(unit.id)}
                onToggle={() => toggle(unit)}
                upNextLessonId={step?.lessonId}
              />
            ))}
            {(course.comingSoon ?? []).map((soon) => (
              <p key={soon.title} className="rounded-card border border-dashed border-line px-5 py-4 font-semibold text-muted">
                Coming soon: {soon.title}
              </p>
            ))}
          </div>

          <ExamCard course={course} progress={progress} headingLevel={2} className="mt-10" />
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
