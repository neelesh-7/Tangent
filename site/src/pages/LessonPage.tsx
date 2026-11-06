import { useCallback, useMemo, useRef, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ComingSoonLesson as ComingSoonLessonView } from '../components/course/ComingSoonLesson'
import { adjacentReadyLessons, lessonLevels, lessonNumber, paths, questionCount, unitOf } from '../components/course/courseHelpers'
import { LessonBreadcrumb } from '../components/course/LessonBreadcrumb'
import { LessonPager, PracticeCard, ReviewCard, SkillsCard, UnitTestCard } from '../components/course/LessonCards'
import { ExtensionBadge } from '../components/course/LessonRow'
import { ReportButton } from '../components/feedback/ReportButton'
import { FEATURES } from '../config'
import { Container } from '../components/layout/Container'
import { NotFoundView } from '../components/layout/NotFoundView'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { LessonGoals } from '../components/lesson/LessonGoals'
import { LessonNotes } from '../components/lesson/LessonNotes'
import { LessonResources } from '../components/lesson/LessonResources'
import { LessonTabs, type LessonTab } from '../components/lesson/LessonTabs'
import { createPlaybackTime } from '../components/lesson/playbackTime'
import { Transcript, TranscriptSkeleton } from '../components/lesson/Transcript'
import { bestUnitTest, unitTestInfo } from '../components/lesson/unitTest'
import { UpNextBar } from '../components/lesson/UpNextBar'
import { useTranscript } from '../components/lesson/useTranscript'
import { LiveCalloutList, LiveChapterList } from '../components/lesson/VideoLists'
import { MasterySquares } from '../components/progress/MasterySquares'
import { ClockIcon } from '../components/ui/Icon'
import { prepareCallouts } from '../components/video/callouts'
import { EndCard } from '../components/video/EndCard'
import { VideoPlayer } from '../components/video/VideoPlayer'
import { findLessonBySlugs, type LessonLocation } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { nextStep, type NextStep } from '../lib/nextStep'
import { lessonStatus, mistakes } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'
import type { ProgressState } from '../lib/progress/types'

export default function LessonPage() {
  const { courseSlug = '', unitSlug = '', lessonSlug = '' } = useParams()
  const loc = findLessonBySlugs(courseSlug, unitSlug, lessonSlug)
  if (!loc) {
    return (
      <NotFoundView
        title="We couldn’t find that lesson."
        message="The link might be out of date. Every lesson is listed on the course page."
      />
    )
  }
  return loc.lesson.status === 'ready' ? <ReadyLesson key={loc.lesson.id} loc={loc} /> : <ComingSoonLesson key={loc.lesson.id} loc={loc} />
}

/** keeps "20 min" / "12 questions" together when the end card wraps on a phone */
const NBSP = '\u00a0'

type TabId = 'notes' | 'transcript' | 'chapters' | 'corrections'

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

/**
 * The step for the Up-next bar. `nextStep` (WP3) returns null for a brand-new
 * visitor; on a lesson page the lesson's own practice is still the natural
 * next thing, so offer that instead of an empty bar.
 */
function upNext(progress: ProgressState, course: Course, lesson: Lesson): NextStep | null {
  let step: NextStep | null = null
  try {
    step = nextStep(progress, course, { lessonId: lesson.id })
  } catch {
    step = null
  }
  if (step) return step
  if (!lesson.practice) return null
  return {
    kind: 'practice',
    label: `Practice · ${lesson.title}`,
    short: 'Practice',
    meta: `${questionCount(lesson.practice)} questions · ~${lesson.practice.targetMinutes} min`,
    href: paths.practice(lesson.id),
    lessonId: lesson.id,
    action: 'Start',
  }
}

function ReadyLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  const progress = useProgress()
  const [params] = useSearchParams()
  const { pathname, search } = useLocation()
  const startAt = parseStart(params.get('t'))
  const status = lessonStatus(progress, lesson)
  const levels = lessonLevels(progress, lesson)
  const mistakeCount = mistakes(progress, { lessonId: lesson.id }).length
  const { prev, next, nextAny } = adjacentReadyLessons(course, lesson.id)
  const unitTest = unitTestInfo(unit)
  const unitTestBest = bestUnitTest(progress, unit.id)
  useDocumentTitle(`${lesson.title}${course.code ? ` — ${course.code}` : ''}`)

  // The video, shared with the notes, transcript and chapter lists.
  const playerRef = useRef<{ seek(t: number): void }>(null)
  const [time] = useState(createPlaybackTime)
  const seek = useCallback((t: number) => playerRef.current?.seek(t), [])
  const endRef = useRef<HTMLDivElement>(null)
  const video = lesson.video

  const transcript = useTranscript(video?.captions)
  const callouts = useMemo(() => prepareCallouts(video?.callouts), [video?.callouts])
  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0 || Boolean(lesson.notes)

  // Notes · Transcript · Chapters · Corrections (a tab only when it has something to show)
  const available: TabId[] = []
  if (hasNotes) available.push('notes')
  if (video && (transcript.status === 'loading' || transcript.status === 'ready')) available.push('transcript')
  if (video && video.chapters.length > 0) available.push('chapters')
  if (callouts.length > 0) available.push('corrections')
  const [tab, setTab] = useState<TabId>(() => available[0] ?? 'notes')
  const activeTab = available.includes(tab) ? tab : (available[0] ?? 'notes')
  const tabs: LessonTab<TabId>[] = available.map((id): LessonTab<TabId> => {
    switch (id) {
      case 'notes':
        return { id, label: 'Notes', panel: <LessonNotes lesson={lesson} onSeek={seek} time={time} /> }
      case 'transcript':
        return {
          id,
          label: 'Transcript',
          panel:
            transcript.status === 'ready' ? (
              <Transcript rows={transcript.rows} time={time} onSeek={seek} active={activeTab === 'transcript'} />
            ) : (
              <TranscriptSkeleton />
            ),
        }
      case 'chapters':
        return { id, label: 'Chapters', count: video?.chapters.length, panel: <LiveChapterList chapters={video?.chapters ?? []} time={time} onSeek={seek} /> }
      case 'corrections':
        return { id, label: 'Corrections', count: callouts.length, panel: <LiveCalloutList callouts={callouts} time={time} onSeek={seek} /> }
    }
  })

  const step = upNext(progress, course, lesson)
  const watchHere =
    step && step.kind === 'video' && step.lessonId === lesson.id && video
      ? () => {
          const now = time.get()
          const saved = progress.videos[lesson.id]?.lastPositionSec ?? 0
          const at = now > 0 ? now : saved
          seek(at >= video.durationSec - 2 ? 0 : at)
        }
      : undefined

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
      <LessonBreadcrumb course={course} unit={unit} />

      <header className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-accent-ink">Lesson {lessonNumber(unit, lesson)}</p>
            {lesson.extension ? <ExtensionBadge /> : null}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl">{lesson.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-muted">{lesson.summary}</p>
          {lesson.goals && lesson.goals.length > 0 ? <LessonGoals goals={lesson.goals} className="mt-4" /> : null}
        </div>
        {levels.length > 0 ? (
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted lg:mt-6">
            <span>Lesson mastery</span>
            <MasterySquares levels={levels} size="md" />
          </div>
        ) : null}
      </header>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] xl:gap-8">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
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

          {step ? <UpNextBar step={step} onWatch={watchHere} endRef={endRef} /> : null}

          <LessonResources lesson={lesson} />

          {tabs.length > 0 ? <LessonTabs label="About this lesson" tabs={tabs} value={activeTab} onChange={setTab} className="pt-4" /> : null}
        </div>

        <aside aria-label="Practise this lesson" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--app-header-h)+1.5rem)] lg:-m-1 lg:max-h-[calc(100dvh-var(--app-header-h)-2.5rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-1">
            <PracticeCard lesson={lesson} status={status} />
            <UnitTestCard unit={unit} info={unitTest} best={unitTestBest} />
            {mistakeCount > 0 ? <ReviewCard lessonId={lesson.id} count={mistakeCount} /> : null}
          </div>
        </aside>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
          {lesson.skills.length > 0 ? <SkillsCard lesson={lesson} levels={levels} /> : null}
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
  useDocumentTitle(`${lesson.title} — coming soon`)
  return (
    <Container size="narrow" className="pb-4 pt-4 sm:pt-6">
      <ComingSoonLessonView course={course} unit={unit} lesson={lesson} />
    </Container>
  )
}
