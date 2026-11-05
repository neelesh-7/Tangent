import { useCallback, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ComingSoonLesson as ComingSoonLessonView } from '../components/course/ComingSoonLesson'
import { numberedTitle, paths, questionCount } from '../components/course/courseHelpers'
import { nextAfterLesson, previousLesson } from '../components/course/lessonOrder'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { Container } from '../components/layout/Container'
import { LESSONS_CRUMB } from '../components/layout/crumbs'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LessonNotes } from '../components/lesson/LessonNotes'
import { createPlaybackTime, type PlaybackTime } from '../components/lesson/playbackTime'
import { Transcript, TranscriptSkeleton } from '../components/lesson/Transcript'
import { useTranscript } from '../components/lesson/useTranscript'
import { notesPrintHref, worksheetHref } from '../components/print/printPaths'
import { Button } from '../components/ui/Button'
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, PencilIcon, PrinterIcon } from '../components/ui/Icon'
import { EndCard } from '../components/video/EndCard'
import { VideoPlayer } from '../components/video/VideoPlayer'
import { findLessonBySlugs, type LessonLocation } from '../content'
import type { Lesson } from '../content/types'

export default function LessonPage() {
  const { courseSlug = '', unitSlug = '', lessonSlug = '' } = useParams()
  const loc = findLessonBySlugs(courseSlug, unitSlug, lessonSlug)
  if (!loc) {
    return <NotFoundView title="We couldn’t find that lesson." message="The link might be out of date. Every lesson is on the Lessons page." />
  }
  // the registry only holds published lessons, so the coming-soon view is never reached from a link
  return loc.lesson.status === 'ready' ? <ReadyLesson key={loc.lesson.id} loc={loc} /> : <ComingSoonLesson key={loc.lesson.id} loc={loc} />
}

/** `?t=90` (shared links) → start the video there. */
function parseStart(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** "About 20 min" — how long the practice takes (the only thing needed to decide to start it). */
function practiceMeta(lesson: Lesson): string | null {
  return lesson.practice && questionCount(lesson.practice) > 0 ? `About ${lesson.practice.targetMinutes} min` : null
}

const textLink = 'inline-flex min-h-8 items-center rounded-md font-semibold text-brand-ink underline-offset-4 hover:underline pointer-coarse:min-h-11'

/**
 * One lesson, top to bottom: where you are, the title, the video, ONE button to practise it,
 * the printables, the written notes, the transcript (folded away), then Previous / Next.
 * (The lesson's one-line summary lives on the lesson list only.)
 */
function ReadyLesson({ loc }: { loc: LessonLocation }) {
  const { lesson } = loc
  const [params] = useSearchParams()
  const startAt = parseStart(params.get('t'))
  useDocumentTitle(numberedTitle(lesson))

  // The video, shared with the notes ("Watch this part") and the transcript.
  const playerRef = useRef<{ seek(t: number): void }>(null)
  const [time] = useState(createPlaybackTime)
  const seek = useCallback((t: number) => playerRef.current?.seek(t), [])
  const video = lesson.video
  const meta = practiceMeta(lesson)
  const prev = previousLesson(lesson.id)
  const next = nextAfterLesson(lesson.id)

  const endScreen = ({ replay }: { replay: () => void }) => (
    <EndCard
      practice={lesson.practice && meta ? { to: paths.practice(lesson.id), meta } : undefined}
      next={!lesson.practice && next?.kind === 'lesson' ? { to: next.href, title: next.lesson.title } : undefined}
      onReplay={replay}
    />
  )

  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0 || Boolean(lesson.notes)
  const hasSheet = (lesson.practice?.items.length ?? 0) > 0
  const printables = [
    (lesson.notesDoc?.length ?? 0) > 0 ? { label: 'Notes', href: notesPrintHref(lesson.id, 'filled') } : null,
    hasSheet ? { label: 'Worksheet', href: worksheetHref(lesson.id) } : null,
    hasSheet ? { label: 'Solutions', href: worksheetHref(lesson.id, { solutions: true }) } : null,
  ].filter((p): p is { label: string; href: string } => p !== null)

  return (
    <div className="mx-auto w-full max-w-[54rem] px-4 pt-4 sm:px-6 sm:pt-6">
      <Breadcrumb items={[LESSONS_CRUMB, { label: numberedTitle(lesson) }]} />

      <h1 className="mt-3 text-3xl font-extrabold leading-[1.1] text-ink sm:text-4xl">{lesson.title}</h1>

      {video ? (
        <VideoPlayer
          lessonId={lesson.id}
          video={video}
          title={lesson.title}
          startAt={startAt}
          endScreen={endScreen}
          showChapters={false}
          showNotes={false}
          onTimeUpdate={time.set}
          controlRef={playerRef}
          className="mt-6"
        />
      ) : null}

      {lesson.practice && meta ? (
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
          <Button to={paths.practice(lesson.id)} size="lg" leading={<PencilIcon size={18} />} className="w-full sm:w-auto">
            Practise this lesson
          </Button>
          <p className="text-sm text-muted max-sm:text-center">{meta}</p>
        </div>
      ) : null}

      {printables.length > 0 ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-sm text-muted max-sm:justify-center">
          <PrinterIcon size={16} className="shrink-0" />
          <span>Print:</span>
          {printables.map((p, i) => (
            <span key={p.label} className="inline-flex items-center gap-x-2">
              {i > 0 ? <span aria-hidden="true">·</span> : null}
              <a href={p.href} target="_blank" rel="noopener" className={textLink}>
                {p.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </span>
          ))}
        </p>
      ) : null}

      {hasNotes ? (
        <div className="mt-12 border-t border-line pt-10">
          <LessonNotes lesson={lesson} onSeek={video ? seek : undefined} time={time} />
        </div>
      ) : null}

      {video ? <TranscriptDisclosure captions={video.captions} time={time} onSeek={seek} /> : null}

      {prev || next ? (
        <nav aria-label="Previous and next" className="mt-14 grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
          {prev ? (
            <Link to={prev.href} className="group flex min-h-11 items-center gap-2 rounded-lg font-semibold text-ink hover:text-brand-ink">
              <ArrowLeftIcon size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
              <span className="min-w-0">
                <span className="text-muted">Previous:</span> {prev.lesson.title}
              </span>
            </Link>
          ) : (
            <span aria-hidden="true" className="max-sm:hidden" />
          )}
          {next ? (
            <Link to={next.href} className="group flex min-h-11 items-center gap-2 rounded-lg font-semibold text-ink hover:text-brand-ink sm:justify-end sm:text-right">
              <span className="min-w-0">
                <span className="text-muted">Next:</span> {next.kind === 'lesson' ? next.lesson.title : next.label}
              </span>
              <ArrowRightIcon size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          ) : null}
        </nav>
      ) : null}
      {/* "Report a mistake" is in the footer, with this page's address */}
    </div>
  )
}

/** "Show transcript": the captions as text, folded away until asked for. Hidden if the lesson has none. */
function TranscriptDisclosure({ captions, time, onSeek }: { captions: string | undefined; time: PlaybackTime; onSeek: (t: number) => void }) {
  const transcript = useTranscript(captions)
  const [open, setOpen] = useState(false)
  if (transcript.status !== 'loading' && transcript.status !== 'ready') return null
  return (
    <details className="group/t mt-10" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg font-semibold text-brand-ink hover:underline [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon size={18} className="transition-transform group-open/t:rotate-180 motion-reduce:transition-none" />
        {open ? 'Hide transcript' : 'Show transcript'}
      </summary>
      <div className="mt-3">
        {transcript.status === 'ready' ? <Transcript rows={transcript.rows} time={time} onSeek={onSeek} active={open} /> : <TranscriptSkeleton />}
      </div>
    </details>
  )
}

function ComingSoonLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  useDocumentTitle(lesson.title)
  return (
    <Container size="narrow" className="pb-4 pt-4 sm:pt-6">
      <ComingSoonLessonView course={course} unit={unit} lesson={lesson} />
    </Container>
  )
}
