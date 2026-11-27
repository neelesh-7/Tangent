import { useMemo, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { hasSkillActivity } from '../components/course/assessmentInfo'
import { lessonNumber, paths, unitHeading, unitLabel } from '../components/course/courseHelpers'
import { SkillGrid } from '../components/course/SkillGrid'
import { SkillMastery } from '../components/course/SkillMastery'
import { UpNextCard } from '../components/course/UpNextCard'
import '../components/home/home.css'
import { unitFacts } from '../components/home/unitFacts'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { STAGE_PRESETS, useStagePage, useStageSection } from '../components/stage'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ArrowRightIcon, ChevronRightIcon, ClockIcon, PlayIcon, PrinterIcon } from '../components/ui/Icon'
import { LARGE_TITLE, PageHeader } from '../components/ui/PageHeader'
import { Row, RowArrow, RowList } from '../components/ui/Rows'
import { UnitLessonRow } from '../components/unit/UnitLessonRow'
import { UnitTestRow } from '../components/unit/UnitTestRow'
import { getCourse } from '../content'
import type { Course, Unit } from '../content/types'
import { useReveal, useScrollRefresh, useStaggerIn } from '../lib/motion'
import { nextStep, type NextStep } from '../lib/nextStep'
import type { ProgressState } from '../lib/progress/types'
import { useProgress } from '../lib/progress/store'

export default function UnitPage() {
  const { courseSlug = '', unitSlug = '' } = useParams()
  const course = getCourse(courseSlug)
  const unit = course?.units.find((u) => u.slug === unitSlug)
  if (!course || !unit) {
    return <NotFoundView title="We couldn’t find that unit." message="It may have moved, or the link is missing a piece. Every unit is listed on the Units page." />
  }
  return <UnitView key={unit.id} course={course} unit={unit} />
}

/** Section spacing, as on the home page: a section's title, then its rows. */
const SECTION = 'tg-home-pad pt-[calc(3.5rem+4vw)]'
const UNDER_TITLE = 'mt-[calc(1.5rem+2vw)]'

/**
 * A section title on this page ("Lessons", "Skills"): the same size as the unit title above it
 * (PageHeader's large size), not the home page's huge one, so no section title outgrows the h1
 * (owner, Nov 26). Like every section title it sits at the content edge and rises into place line
 * by line as it scrolls in (at once with motion reduced).
 */
function UnitSectionTitle({ id, children }: { id: string; children: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useReveal(ref)
  return (
    <h2 ref={ref} id={id} className={`${LARGE_TITLE} text-ink`}>
      {children}
    </h2>
  )
}

/**
 * A unit's page over the 3D ring, which shows this unit's covers (docs/REDESIGN.md section 6): the
 * breadcrumb, the page header ("Unit 1" in the left column, the unit title one size down from huge
 * so a long one takes two lines, its summary and facts, and the page's one filled button: the Up
 * next card, or "Start with Lesson 1.1" for a new visitor), then the lessons as rows that open into their details, the skills, the unit test as a
 * row, the unit's printables and the previous and next units as big rows. The section titles take
 * the unit title's size (UnitSectionTitle), so the h1 stays the largest heading. Titles rise into place
 * and rows stagger in (no parallax: students read here). Every text block sits on the ring in ink
 * with the ring's soft shadow (home.css); the skills grid and the Up next card are solid panels.
 */
function UnitView({ course, unit }: { course: Course; unit: Unit }) {
  const progress = useProgress()
  useDocumentTitle(`${unitHeading(unit)} · ${course.title}`)
  useStagePage({ ...STAGE_PRESETS.unit, set: { unit: unit.id } })
  const rootRef = useRef<HTMLDivElement>(null)
  useScrollRefresh(rootRef)
  const ready = unit.lessons.filter((l) => l.status === 'ready')
  const step = useMemo(() => (ready.length > 0 ? nextStep(progress, course, { unitId: unit.id }) : null), [progress, course, unit.id, ready.length])
  const index = course.units.indexOf(unit)
  const prev = course.units[index - 1]
  const next = course.units[index + 1]
  const first = ready[0]
  // exactly one filled button per page: the Up next card, else "Start" for a new visitor
  const startHere = !step && first ? first : null
  // the lesson to show opened: the one the learner should do next
  const openId = step?.lessonId ?? startHere?.id ?? null
  const empty = unit.lessons.length === 0

  return (
    <div ref={rootRef} className="tg-ring-text pb-[calc(2rem+3vw)]">
      <Container size="wide">
        <nav aria-label="Breadcrumb" className="pt-3 text-body md:pt-5">
          <ol className="flex flex-wrap items-center gap-x-2 text-ink">
            <li>
              <Link to={paths.units()} className="inline-flex min-h-11 min-w-11 items-center rounded-sm underline decoration-1 underline-offset-[0.22em] hover:decoration-2">
                Units
              </Link>
            </li>
            <li aria-hidden="true" className="flex items-center">
              <ChevronRightIcon size={16} />
            </li>
            <li aria-current="page" className="font-medium">
              {unitLabel(unit)}
            </li>
          </ol>
        </nav>

        <PageHeader
          eyebrow={<span className="text-ink">{unitLabel(unit)}</span>}
          title={unit.title}
          titleSize="large"
          description={<p className="text-ink">{empty ? 'The lessons for this unit will be added once their videos are recorded.' : unit.summary}</p>}
          actions={
            startHere ? (
              <Button to={paths.lesson(course, unit, startHere)} leading={<PlayIcon size={15} />} trailing={<ArrowRightIcon size={18} />} className="w-full sm:w-auto">
                Start with Lesson {lessonNumber(unit, startHere)}
              </Button>
            ) : null
          }
        >
          {empty ? null : <p className="text-body text-ink">{unitFacts(progress, unit)}</p>}
          {!empty && ready.length === 0 ? (
            <p className="mt-4 max-w-[52ch] text-body text-ink">No videos in this unit yet. Each lesson opens here as soon as its video is recorded.</p>
          ) : null}
          {step ? <UpNextCard step={step} tone="flat" className="mt-6 max-w-[46rem]" /> : null}
        </PageHeader>
      </Container>

      {empty ? (
        <ComingLater course={course} />
      ) : (
        <>
          <LessonsSection course={course} unit={unit} progress={progress} upNextId={step?.lessonId ?? null} openId={openId} />
          {ready.length > 0 ? <SkillsSection course={course} unit={unit} progress={progress} step={step} /> : null}
          <TestSection unit={unit} progress={progress} />
          {ready.length > 0 ? <UnitResources unit={unit} /> : null}
        </>
      )}

      <OtherUnits course={course} progress={progress} prev={prev} next={next} />
    </div>
  )
}

function LessonsSection({
  course,
  unit,
  progress,
  upNextId,
  openId,
}: {
  course: Course
  unit: Unit
  progress: ProgressState
  upNextId: string | null
  openId: string | null
}) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef, { deps: [unit.lessons.length] })
  return (
    <section aria-labelledby="lessons-heading" className={SECTION}>
      <UnitSectionTitle id="lessons-heading">Lessons</UnitSectionTitle>
      <RowList ref={listRef} className={UNDER_TITLE}>
        {unit.lessons.map((lesson) => (
          <UnitLessonRow
            // a row takes defaultOpen only when it mounts: when progress arrives after load (another
            // tab, or account sync), the new Up next row remounts open and the old one remounts closed
            key={openId === lesson.id ? `${lesson.id}:open` : lesson.id}
            course={course}
            unit={unit}
            lesson={lesson}
            progress={progress}
            upNext={upNextId === lesson.id}
            defaultOpen={openId === lesson.id}
          />
        ))}
      </RowList>
    </section>
  )
}

/** The unit's skills: the mastery line (once anything is checked) and one square per skill, by lesson, on a solid panel. */
function SkillsSection({ course, unit, progress, step }: { course: Course; unit: Unit; progress: ProgressState; step: NextStep | null }) {
  const sectionRef = useRef<HTMLElement>(null)
  // from here down the ring turns bigger and leans, still on this unit's covers
  useStageSection(sectionRef, { ...STAGE_PRESETS.units, set: { unit: unit.id } })
  return (
    <section ref={sectionRef} aria-labelledby="skills-heading" className={SECTION}>
      <UnitSectionTitle id="skills-heading">Skills</UnitSectionTitle>
      <div className={`${UNDER_TITLE} md:grid-row-cols`}>
        <div data-stage-ignore="" className="min-w-0 rounded-card border border-line bg-surface p-5 sm:p-6 md:col-span-2 md:col-start-2">
          <SkillMastery progress={progress} scope={unit} />
          {/* the mastery line above is hidden for a new visitor: no gap left in its place */}
          <SkillGrid course={course} progress={progress} units={[unit]} upNext={step} showTitles={false} className={hasSkillActivity(progress, unit) ? 'mt-4' : undefined} />
        </div>
      </div>
    </section>
  )
}

function TestSection({ unit, progress }: { unit: Unit; progress: ProgressState }) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef)
  return (
    <section aria-labelledby="test-heading" className={SECTION}>
      <UnitSectionTitle id="test-heading">Unit test</UnitSectionTitle>
      <RowList ref={listRef} as="ul" className={UNDER_TITLE}>
        <UnitTestRow unit={unit} progress={progress} />
      </RowList>
    </section>
  )
}

/** The four unit packages, as linked rows (the whole row is the link). */
function UnitResources({ unit }: { unit: Unit }) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef)
  const items: { label: string; to: string }[] = [
    { label: 'Unit notes package', to: paths.unitPrint(unit.id, 'notes') },
    { label: 'Unit notes package (filled in)', to: paths.unitPrint(unit.id, 'notes-filled') },
    { label: 'Unit workbook', to: paths.unitPrint(unit.id, 'workbook') },
    { label: 'Unit workbook solutions', to: paths.unitPrint(unit.id, 'workbook-solutions') },
  ]
  return (
    <section aria-labelledby="resources-heading" className={SECTION}>
      <UnitSectionTitle id="resources-heading">Unit resources</UnitSectionTitle>
      <div className={`${UNDER_TITLE} md:grid-row-cols`}>
        <p className="max-w-[52ch] text-body text-ink md:col-span-2 md:col-start-2">Recorded lessons only. Print, or save as PDF from the print dialog.</p>
      </div>
      <RowList ref={listRef} as="ul" className="mt-6">
        {items.map((it) => (
          <Row key={it.label} label={<PrinterIcon size={20} className="size-[0.8em]" />} title={it.label} titleAs="p" to={it.to} stretch />
        ))}
      </RowList>
    </section>
  )
}

/** Previous and next unit as big rows; the whole row is the link, its arrow points the way. */
function OtherUnits({ course, progress, prev, next }: { course: Course; progress: ProgressState; prev?: Unit; next?: Unit }) {
  const listRef = useRef<HTMLElement>(null)
  useStaggerIn(listRef, { deps: [prev?.id, next?.id] })
  if (!prev && !next) return null
  const row = (unit: Unit, label: string, back: boolean) => (
    <Row
      key={label}
      label={label}
      title={unitHeading(unit)}
      titleAs="p"
      titleClassName="text-medium text-ink md:text-large"
      to={paths.unit(course, unit)}
      stretch
      meta={unitFacts(progress, unit)}
      metaClassName="text-ink"
      aside={
        back ? (
          <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
            <RowArrow className="rotate-180 group-hover/row:rotate-[225deg]" />
          </span>
        ) : undefined
      }
    />
  )
  return (
    <nav aria-label="Other units" className="tg-home-pad pt-[calc(3.5rem+4vw)]">
      <RowList ref={listRef} as="ul">
        {prev ? row(prev, 'Previous unit', true) : null}
        {next ? row(next, 'Next unit', false) : null}
      </RowList>
    </nav>
  )
}

function ComingLater({ course }: { course: Course }) {
  return (
    <section aria-label="Coming later" className={SECTION}>
      <div data-stage-ignore="" className="md:grid-row-cols">
        <EmptyState
          className="md:col-span-2 md:col-start-2"
          icon={<ClockIcon size={24} />}
          title="Coming later"
          actions={
            <Button to={paths.course(course)} variant="secondary">
              All units
            </Button>
          }
        >
          This unit is part of the course outline. Its lessons, practice and unit test appear here once the videos are recorded.
        </EmptyState>
      </div>
    </section>
  )
}
