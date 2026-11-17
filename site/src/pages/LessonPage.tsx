import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ComingSoonLesson as ComingSoonLessonView } from '../components/course/ComingSoonLesson'
import { adjacentReadyLessons, lessonLevels, lessonNumber, paths, questionCount, unitOf } from '../components/course/courseHelpers'
import { LessonBreadcrumb } from '../components/course/LessonBreadcrumb'
import { LessonPager, ReviewCard } from '../components/course/LessonCards'
import { ExtensionBadge } from '../components/course/LessonRow'
import { ReportButton } from '../components/feedback/ReportButton'
import { FEATURES } from '../config'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LessonGoals } from '../components/lesson/LessonGoals'
import { LessonNotes } from '../components/lesson/LessonNotes'
import { LessonTabs, type LessonTab } from '../components/lesson/LessonTabs'
import { createPlaybackTime } from '../components/lesson/playbackTime'
import { Transcript, TranscriptSkeleton } from '../components/lesson/Transcript'
import { unitTestInfo } from '../components/lesson/unitTest'
import { UpNextBar } from '../components/lesson/UpNextBar'
import { useTranscript } from '../components/lesson/useTranscript'
import { MasterySquares } from '../components/progress/MasterySquares'
import { ClockIcon } from '../components/ui/Icon'
import { EndCard } from '../components/video/EndCard'
import { VideoPlayer } from '../components/video/VideoPlayer'
import { findLessonBySlugs, type LessonLocation } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { practiceStepFor } from '../lib/nextStep'
import { mistakes } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'
import { statsVideoJump } from '../lib/stats'

export default function LessonPage() {
  const { courseSlug = '', unitSlug = '', lessonSlug = '' } = useParams()
  const loc = findLessonBySlugs(courseSlug, unitSlug, lessonSlug)
  if (!loc) {
    return (
      <NotFoundView
        title="We couldn’t find that lesson."
        message="The link might be out of date. You can find every lesson through the Units page."
      />
    )
  }
  return loc.lesson.status === 'ready' ? <ReadyLesson key={loc.lesson.id} loc={loc} /> : <ComingSoonLesson key={loc.lesson.id} loc={loc} />
}

/** keeps "20 min" / "12 questions" together when the end card wraps on a phone */
const NBSP = '\u00a0'

type TabId = 'notes' | 'transcript'

/** `?t=90` (search results and shared links) → start the video there. */
function parseStart(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function withUnit(course: Course, lesson: Lesson | undefined): { unit: Unit; lesson: Lesson } | undefined {
  const unit = lesson ? unitOf(course, lesson.id) : undefined
  return unit && lesson ? { unit, lesson } : undefined
}

function ReadyLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  const progress = useProgress()
  const [params] = useSearchParams()
  const { pathname, search } = useLocation()
  const startAt = parseStart(params.get('t'))
  // anonymous counts (lib/stats): the lesson was opened at a time (a Rewatch or shared link)
  useEffect(() => {
    if (startAt !== undefined) statsVideoJump(lesson.id)
  }, [lesson.id, startAt])
  const levels = lessonLevels(progress, lesson)
  const mistakeCount = mistakes(progress, { lessonId: lesson.id }).length
  const { prev, next, nextAny } = adjacentReadyLessons(course, lesson.id)
  const unitTest = unitTestInfo(unit)
  useDocumentTitle(`${lesson.title}${course.code ? ` · ${course.code}` : ''}`)

  // The video, shared with the notes and the transcript.
  const playerRef = useRef<{ seek(t: number): void }>(null)
  const [time] = useState(createPlaybackTime)
  const seek = useCallback((t: number) => playerRef.current?.seek(t), [])
  const endRef = useRef<HTMLDivElement>(null)
  const video = lesson.video

  const transcript = useTranscript(video?.captions)
  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0 || Boolean(lesson.notes)

  // Notes · Transcript (a tab only when it has something to show)
  const available: TabId[] = []
  if (hasNotes) available.push('notes')
  if (video && (transcript.status === 'loading' || transcript.status === 'ready')) available.push('transcript')
  const [tab, setTab] = useState<TabId>(() => available[0] ?? 'notes')
  const activeTab = available.includes(tab) ? tab : (available[0] ?? 'notes')
  const tabs: LessonTab<TabId>[] = available.map(
    (id): LessonTab<TabId> =>
      id === 'notes'
        ? { id, label: 'Notes', panel: <LessonNotes lesson={lesson} onSeek={seek} time={time} /> }
        : {
            id,
            label: 'Transcript',
            panel:
              transcript.status === 'ready' ? (
                <Transcript rows={transcript.rows} time={time} onSeek={seek} active={activeTab === 'transcript'} />
              ) : (
                <TranscriptSkeleton />
              ),
          },
  )

  // Under the video, always this lesson's practice (owner)
  const step = practiceStepFor(progress, unit, lesson)

  const nextLoc = withUnit(course, next)
  const endScreen = ({ replay }: { replay: () => void }) => (
    <EndCard
      practice={
        lesson.practice
          ? { to: paths.practice(lesson.id), meta: `~${questionCount(lesson.practice)}${NBSP}questions · ~${lesson.practice.targetMinutes}${NBSP}min` }
          : undefined
      }
      unitTest={unitTest.available ? { to: paths.unitTest(unit.id), title: `Unit ${unit.number} test`, meta: unitTest.meta } : undefined}
      next={nextLoc ? { to: paths.lesson(course, nextLoc.unit, nextLoc.lesson), title: nextLoc.lesson.title } : undefined}
      onReplay={replay}
    />
  )

  return (
    <Container size="wide" className="pb-4 pt-4 sm:pt-6">
      <div className="mx-auto max-w-5xl">
        <LessonBreadcrumb course={course} unit={unit} />

        <header className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Lesson {lessonNumber(unit, lesson)}</p>
              {lesson.extension ? <ExtensionBadge /> : null}
            </div>
            <h1 className="mt-1.5 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl">{lesson.title}</h1>
            {lesson.goals && lesson.goals.length > 0 ? <LessonGoals goals={lesson.goals} className="mt-4" /> : null}
          </div>
          {levels.length > 0 ? (
            <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted lg:mt-6">
              <span>Lesson mastery</span>
              <MasterySquares levels={levels} size="md" />
            </div>
          ) : null}
        </header>

        <div className="mt-6 min-w-0 space-y-4">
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
            />
          ) : (
            <div className="grid aspect-video place-items-center rounded-card border border-dashed border-line-strong bg-surface text-center">
              <div className="px-6">
                <ClockIcon size={28} className="mx-auto text-muted" />
                <p className="mt-2 font-semibold text-ink">The video for this lesson is on its way</p>
                <p className="mt-1 text-sm text-muted">Practice is ready now.</p>
              </div>
            </div>
          )}

          {step ? <UpNextBar step={step} endRef={endRef} /> : null}
          {mistakeCount > 0 ? <ReviewCard lessonId={lesson.id} count={mistakeCount} /> : null}

          {tabs.length > 0 ? <LessonTabs label="About this lesson" tabs={tabs} value={activeTab} onChange={setTab} className="pt-4" /> : null}
        </div>

        <div className="mt-6 min-w-0 space-y-6">
          <LessonPager course={course} prev={withUnit(course, prev)} next={nextLoc} upcoming={next ? undefined : withUnit(course, nextAny)} />
          {FEATURES.reports ? (
            <div ref={endRef} className="flex justify-center border-t border-line pt-3">
              <ReportButton context={{ kind: 'lesson', lessonId: lesson.id, path: `${pathname}${search}` }} variant="link" />
            </div>
          ) : (
            <div ref={endRef} />
          )}
        </div>
      </div>
    </Container>
  )
}

function ComingSoonLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  useDocumentTitle(`${lesson.title} (coming soon)`)
  return (
    <Container size="narrow" className="pb-4 pt-4 sm:pt-6">
      <ComingSoonLessonView course={course} unit={unit} lesson={lesson} />
    </Container>
  )
}
