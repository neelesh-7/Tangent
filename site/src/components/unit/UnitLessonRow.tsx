import { Link } from 'react-router-dom'
import type { Course, Lesson, Unit } from '../../content/types'
import type { ProgressState } from '../../lib/progress/types'
import { formatClock, formatMinutes, lessonNumber, lessonState, paths, questionCount, safeLessonStatus } from '../course/courseHelpers'
import { ExtensionBadge } from '../course/LessonRow'
import { LessonStatusIcon } from '../course/LessonStatusIcon'
import { lessonIdOf } from '../home/ringLesson'
import { notesPrintHref, worksheetHref } from '../print/printPaths'
import { useFocusLesson } from '../stage'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ClockIcon, PencilIcon, PlayIcon } from '../ui/Icon'
import { Row } from '../ui/Rows'
import { VisuallyHidden } from '../ui/VisuallyHidden'
import { keepPlainMathTogether } from './plainMath'
import './unit.css'

/** The small capital labels inside an opened lesson ("Learn", "Practice"), like the home page's "Ontario curriculum". */
const DETAIL_LABEL = 'text-sm font-medium uppercase tracking-[0.12em] text-ink'

export interface UnitLessonRowProps {
  course: Course
  unit: Unit
  lesson: Lesson
  progress: ProgressState
  /** this lesson holds the learner's Up next step */
  upNext?: boolean
  /** the details start open (the Up next lesson, or the first lesson for a new visitor) */
  defaultOpen?: boolean
}

/**
 * One lesson on the Unit page as an imdday lineup row (docs/REDESIGN.md section 6): its number in
 * the left column, its title (the link to the lesson) with its status, minutes and badges, its
 * printables (Notes blank and filled in, Worksheet, Solutions) always in view under them (owner,
 * Nov 6: the lesson resources on every lesson card), and an arrow button that opens its details
 * under it, like imdday's opened lineup row: the summary, Learn (the video and how much of it is
 * watched) and Practice (questions, minutes, best score and the Practice button). A coming-soon
 * lesson is not a link and has no details: its summary shows under its title.
 *
 * Focusing the title link, or resting a mouse on it, opens the lesson's card in place on the ring
 * behind the page (useFocusLesson): it grows where it is, still dimmed like the rest of the ring
 * since the page's text is over it, and the ring turns it into view. Nothing pops out over the text,
 * and the card stays closed while the next section's setting blends in. Moving the mouse off the
 * link hands the ring back to a lesson link that still has keyboard focus.
 */
export function UnitLessonRow({ course, unit, lesson, progress, upNext = false, defaultOpen = false }: UnitLessonRowProps) {
  const focusLesson = useFocusLesson()
  const ready = lesson.status === 'ready'
  const status = safeLessonStatus(progress, lesson)
  const state = lessonState(lesson, status)
  const href = paths.lesson(course, unit, lesson)
  const num = lessonNumber(unit, lesson)

  const title = ready ? (
    <Link
      to={href}
      data-lesson-id={lesson.id}
      className="tg-unit-lesson-link rounded-sm underline-offset-[0.06em] hover:underline"
      onFocus={() => focusLesson(lesson.id)}
      onBlur={() => focusLesson(null)}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') focusLesson(lesson.id)
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return
        // a lesson link with keyboard focus keeps its card open
        focusLesson(lessonIdOf(document.activeElement, e.currentTarget))
      }}
    >
      {lesson.title}
    </Link>
  ) : (
    <span>{lesson.title}</span>
  )

  const meta = (
    <>
      <span className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-2">
        <LessonStatusIcon state={state} status={status} size={28} />
        {ready && lesson.video ? <span>{formatMinutes(lesson.video.durationSec)}</span> : null}
        {lesson.extension ? <ExtensionBadge /> : null}
        {ready ? null : (
          <Badge tone="outline" icon={<ClockIcon size={12} />}>
            Video coming soon
          </Badge>
        )}
        {/* an outline pill like the row's other tags (owner: buttons and tags are white pills, never grey-filled) */}
        {upNext ? <Badge tone="outline">Up next for you</Badge> : null}
      </span>
      {ready ? <LessonPrintLinks lesson={lesson} num={num} /> : <p className="mt-3 max-w-[52ch]">{keepPlainMathTogether(lesson.summary)}</p>}
    </>
  )

  return (
    <Row
      data-lesson-row=""
      label={num}
      title={title}
      titleClassName="text-medium text-ink"
      meta={meta}
      metaClassName="text-ink"
      panel={ready ? <LessonDetails course={course} unit={unit} lesson={lesson} progress={progress} /> : undefined}
      panelLabel={`Details of Lesson ${num}: ${lesson.title}`}
      panelClassName="grid-row-cols"
      defaultOpen={ready && defaultOpen}
    />
  )
}

/**
 * A lesson's printables, on its row without opening it: Notes (blank), Notes (filled in), Worksheet
 * and Solutions, each opening in a new tab (the print dialog also saves a PDF). Anything the lesson
 * doesn't have yet is left out (a lesson published from the admin dashboard has neither notes nor
 * practice, so none). Small underlined links in ink, no icons, each a 44 px target at every width:
 * one line from 640 px; on a phone two short columns, the notes over each other beside the worksheet
 * over its solutions (below 360 px they simply wrap). The negative bottom margin keeps the row's
 * bottom space as it was: the last line's target reaches into the row's padding, nothing else is
 * there.
 */
function LessonPrintLinks({ lesson, num }: { lesson: Lesson; num: string }) {
  const links: { label: string; href: string }[] = []
  if ((lesson.notesDoc?.length ?? 0) > 0) {
    links.push({ label: 'Notes (blank)', href: notesPrintHref(lesson.id, 'blank') })
    links.push({ label: 'Notes (filled in)', href: notesPrintHref(lesson.id, 'filled') })
  }
  if ((lesson.practice?.items.length ?? 0) > 0) {
    links.push({ label: 'Worksheet', href: worksheetHref(lesson.id) })
    links.push({ label: 'Solutions', href: worksheetHref(lesson.id, { solutions: true }) })
  }
  if (links.length === 0) return null
  return (
    <ul
      aria-label={`Resources for Lesson ${num}`}
      className="mt-1 -mb-3 flex flex-wrap gap-x-4 text-sm min-[360px]:grid min-[360px]:grid-flow-col min-[360px]:grid-rows-2 min-[360px]:justify-start sm:flex sm:gap-x-6"
    >
      {links.map((l) => (
        <li key={l.label} className="min-w-0">
          <a
            href={l.href}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center rounded-sm text-ink underline decoration-1 underline-offset-[0.22em] transition-[text-decoration-color] hover:decoration-2"
          >
            {l.label}
            <span className="sr-only">
              : {lesson.title} (opens in a new tab)
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** The opened row: the summary, Learn and Practice, in a text column (the printables are on the row itself). */
function LessonDetails({ course, unit, lesson, progress }: { course: Course; unit: Unit; lesson: Lesson; progress: ProgressState }) {
  const status = safeLessonStatus(progress, lesson)
  const href = paths.lesson(course, unit, lesson)
  const practiceQs = questionCount(lesson.practice)
  const watched = status?.videoPct ?? 0
  return (
    <div data-stage-ignore="" className="tg-unit-details col-span-2 col-start-2 min-w-0 pb-row-pad">
      <div className="lg:max-w-[32rem]">
        <p className="max-w-[52ch] text-body text-ink">{keepPlainMathTogether(lesson.summary)}</p>
        <div className="mt-6 grid gap-x-col-gap gap-y-6 sm:grid-cols-2">
          <div className="min-w-0">
            <p className={DETAIL_LABEL}>Learn</p>
            {lesson.video ? (
              <Link to={href} className="group mt-2 flex min-h-11 items-center gap-3 rounded-sm">
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border border-ink text-ink">
                  <PlayIcon size={15} className="ml-0.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium text-ink underline-offset-[0.22em] group-hover:underline">
                    Video · {formatClock(lesson.video.durationSec)}
                    <VisuallyHidden>: {lesson.title}</VisuallyHidden>
                  </span>
                  <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-ink/25">
                    <span className="block h-full rounded-full bg-brand-500" style={{ width: `${watched}%` }} />
                  </span>
                  <span className="mt-1 block text-sm text-ink">{status && status.videoPct > 0 ? `${status.videoPct}% watched` : 'Not watched yet'}</span>
                </span>
              </Link>
            ) : (
              <p className="mt-2 text-body text-ink">Notes only.</p>
            )}
          </div>
          <div className="min-w-0">
            <p className={DETAIL_LABEL}>Practice</p>
            {lesson.practice ? (
              <>
                <p className="mt-2 text-body font-medium text-ink">
                  {practiceQs} questions · ~{lesson.practice.targetMinutes} min
                </p>
                <p className="text-sm text-ink">{status?.practiceBest != null ? `Best ${Math.round(status.practiceBest)}%` : 'Instant feedback on every question'}</p>
                <Button to={paths.practice(lesson.id)} variant="secondary" leading={<PencilIcon size={16} />} className="mt-3">
                  Practice<VisuallyHidden>: {lesson.title}</VisuallyHidden>
                </Button>
              </>
            ) : (
              <p className="mt-2 text-body text-ink">Practice coming soon.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
