import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ComingSoonLesson as ComingSoonLessonView } from '../components/course/ComingSoonLesson'
import { adjacentReadyLessons, lessonNumber, paths, questionCount, unitOf } from '../components/course/courseHelpers'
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
import { LessonProgress } from '../components/lesson/LessonProgress'
import { LessonTabs, type LessonTab } from '../components/lesson/LessonTabs'
import { createPlaybackTime } from '../components/lesson/playbackTime'
import { lessonFactsShown, lessonProgressFacts } from '../components/lesson/progressFacts'
import { Transcript, TranscriptSkeleton } from '../components/lesson/Transcript'
import { unitTestInfo } from '../components/lesson/unitTest'
import { UpNextBar } from '../components/lesson/UpNextBar'
import { useTranscript } from '../components/lesson/useTranscript'
import { ClockIcon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { EndCard } from '../components/video/EndCard'
import { VideoPlayer } from '../components/video/VideoPlayer'
import { findLessonBySlugs, type LessonLocation } from '../content'
import type { Course, Lesson, Unit } from '../content/types'
import { useScrollRefresh } from '../lib/motion'
import { practiceStepFor } from '../lib/nextStep'
import { mistakes } from '../lib/progress/selectors'
import { useProgress } from '../lib/progress/store'
import { statsVideoJump } from '../lib/stats'
import { historyEntry, rememberTab, rememberedTab, type LessonTabId } from './lessonHistory'
import { useSlugRedirect } from './slugRedirect'

export default function LessonPage() {
  const { courseSlug = '', unitSlug = '', lessonSlug = '' } = useParams()
  const loc = findLessonBySlugs(courseSlug, unitSlug, lessonSlug)
  // an old link with the course's id in place of its slug moves to the slug address, ?t= and the hash kept
  const redirect = useSlugRedirect(loc ? paths.lesson(loc.course, loc.unit, loc.lesson) : undefined)
  if (redirect) return redirect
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
const NBSP = ' '

/**
 * The text column from 768 px up: the rows' title column (the left label column plus the gap), where
 * the title starts, so the notes, the tabs and the report link line up under it. Full width on phones.
 */
const TEXT_COLUMN = 'md:pl-[calc(var(--left-col)+var(--col-gap))]'

type TabId = LessonTabId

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

/** "Lesson 1.2" in the header's left column, with the Extension tag under it when the lesson has one. */
function LessonEyebrow({ unit, lesson }: { unit: Unit; lesson: Lesson }) {
  return (
    <>
      Lesson {lessonNumber(unit, lesson)}
      {lesson.extension ? (
        <span className="mt-3 block">
          <ExtensionBadge />
        </span>
      ) : null}
    </>
  )
}

/**
 * A ready lesson (docs/REDESIGN.md section 6), on the site's grid with no 3D ring: the breadcrumb, the
 * page header ("Lesson N.M" in the left column and the title), What you'll learn and the learner's
 * own progress (the video watched and the best practice score) as sections in the text column, the
 * video across the content width (its dark chrome is the player's own), Up next (it pins to the
 * bottom on phones) and the review card, the Notes and Transcript tabs in the text column, then the
 * previous and next lessons as rows, and Report a mistake. Every section title on the page is in
 * the medium size (owner, Nov 28).
 */
function ReadyLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  const progress = useProgress()
  const [params] = useSearchParams()
  const location = useLocation()
  const { pathname, search } = location
  const startAt = parseStart(params.get('t'))
  // anonymous counts (lib/stats): the lesson was opened at a time (a Rewatch or shared link)
  useEffect(() => {
    if (startAt !== undefined) statsVideoJump(lesson.id)
  }, [lesson.id, startAt])
  const allFacts = lessonProgressFacts(progress, lesson)
  // "Your progress" never appears, gains or loses a line, or disappears mid-visit above the playing video
  // (lessonFactsShown): one line per fact the page opened with (ReadyLesson is keyed by lesson.id)
  const [factsAtOpen] = useState(() => allFacts)
  const facts = lessonFactsShown(allFacts, factsAtOpen)
  const mistakeCount = mistakes(progress, { lessonId: lesson.id }).length
  const { prev, next, nextAny } = adjacentReadyLessons(course, lesson.id)
  const unitTest = unitTestInfo(unit)
  useDocumentTitle(`${lesson.title}${course.code ? ` · ${course.code}` : ''}`)
  // the pager's rows stagger in on a scroll trigger: re-measure it whenever the page's height
  // changes (the Notes and Transcript tabs differ by thousands of pixels, a revealed solution, the
  // transcript loading), or a trigger left below the new end of the page never fires
  useScrollRefresh()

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
  // The tab this history entry had open: back from practice, the Transcript is still the open tab where
  // the scroll position puts the learner (both are kept per entry, for this browser tab's session).
  const entry = historyEntry(location)
  const [picked, setPicked] = useState<{ entry: string; tab: TabId }>(() => ({
    entry,
    tab: rememberedTab(entry, lesson.id) ?? available[0] ?? 'notes',
  }))
  // Back or Forward to another entry of this same lesson keeps the page mounted (a link to it with ?t=):
  // that entry's tab, as ScrollRestoration puts back that entry's scroll position
  if (picked.entry !== entry) setPicked({ entry, tab: rememberedTab(entry, lesson.id) ?? picked.tab })
  const tab = picked.tab
  const chooseTab = (id: TabId) => setPicked({ entry, tab: id })
  const activeTab = available.includes(tab) ? tab : (available[0] ?? 'notes')
  useEffect(() => rememberTab(entry, lesson.id, tab), [entry, lesson.id, tab])
  // A tab's body is built the first time the tab is open, then kept while the learner switches (LessonTabs
  // keeps a built panel mounted, hidden, so a revealed example or the transcript's place survive). A
  // hidden panel is neither printed nor found by the browser's search, so nothing is lost by not building
  // it: the transcript (hundreds of lines) is never built for a learner who stays on the notes, and Back
  // to the Transcript does not build the notes.
  const [opened, setOpened] = useState<readonly TabId[]>(() => [activeTab])
  if (!opened.includes(activeTab)) setOpened([...opened, activeTab])
  const built = (id: TabId) => id === activeTab || opened.includes(id)
  const transcriptBody =
    transcript.status === 'ready' ? (
      <Transcript rows={transcript.rows} time={time} onSeek={seek} active={activeTab === 'transcript'} />
    ) : (
      <TranscriptSkeleton />
    )
  const tabs: LessonTab<TabId>[] = available.map(
    (id): LessonTab<TabId> =>
      id === 'notes'
        ? { id, label: 'Notes', panel: built(id) ? <LessonNotes lesson={lesson} onSeek={seek} time={time} /> : null }
        : { id, label: 'Transcript', panel: built(id) ? transcriptBody : null },
  )

  // Under the video, always this lesson's practice (owner)
  const step = practiceStepFor(progress, unit, lesson)
  const hasGoals = (lesson.goals?.length ?? 0) > 0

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
    <Container size="wide" className="pb-[calc(1.5rem+2vw)] pt-4 sm:pt-6">
      <LessonBreadcrumb course={course} unit={unit} />

      {/* the breadcrumb already sits above it: less room over the title than a page that starts with one */}
      <PageHeader eyebrow={<LessonEyebrow unit={unit} lesson={lesson} />} title={lesson.title} className="-mt-[calc(var(--row-pad)*0.9)]" />

      {/* What you'll learn and Your progress: section titles in the medium size under the large title,
          in the text column. Side by side from 1280 px, where Your progress gets a column as wide as
          its title on one line and the goals still have a full reading line; stacked below that */}
      {hasGoals || facts.length > 0 ? (
        <div className={`grid gap-y-10 pb-[max(2.5rem,calc(var(--row-pad)*1.25))] pt-[calc(var(--row-pad)*0.5)] xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-x-[calc(var(--col-gap)*2)] ${TEXT_COLUMN}`}>
          {hasGoals ? <LessonGoals goals={lesson.goals ?? []} /> : null}
          <LessonProgress facts={facts} />
        </div>
      ) : null}

      {/* the video across the content width; from 768 px never taller than the screen under the header,
          so a phone on its side or a short laptop still shows the whole picture and its controls */}
      <div className="min-w-0 md:max-w-[calc((100dvh-7rem)*16/9)]">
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
          <div className="grid aspect-video place-items-center rounded-card border border-dashed border-field bg-surface text-center">
            <div className="px-6">
              <ClockIcon size={28} className="mx-auto text-muted" />
              <p className="mt-2 text-medium text-ink">The video for this lesson is on its way</p>
              <p className="mt-2 text-body text-muted">Practice is ready now.</p>
            </div>
          </div>
        )}

        {step || mistakeCount > 0 ? (
          <div className="mt-4 space-y-4">
            {step ? <UpNextBar step={step} endRef={endRef} /> : null}
            {mistakeCount > 0 ? <ReviewCard lessonId={lesson.id} count={mistakeCount} /> : null}
          </div>
        ) : null}
      </div>

      {tabs.length > 0 ? (
        <div className={`mt-[calc(var(--row-pad)*1.5)] min-w-0 ${TEXT_COLUMN}`}>
          <LessonTabs label="About this lesson" tabs={tabs} value={activeTab} onChange={chooseTab} />
        </div>
      ) : null}

      <LessonPager
        course={course}
        prev={withUnit(course, prev)}
        next={nextLoc}
        upcoming={next ? undefined : withUnit(course, nextAny)}
        className="mt-[calc(var(--row-pad)*2)]"
      />
      {FEATURES.reports ? (
        <div ref={endRef} className={`pt-row-pad ${TEXT_COLUMN}`}>
          {/* a link-styled button among the page's text: underlined, like every link here */}
          <ReportButton
            context={{ kind: 'lesson', lessonId: lesson.id, path: `${pathname}${search}` }}
            variant="link"
            className="underline decoration-1 hover:decoration-2"
          />
        </div>
      ) : (
        <div ref={endRef} />
      )}
    </Container>
  )
}

function ComingSoonLesson({ loc }: { loc: LessonLocation }) {
  const { course, unit, lesson } = loc
  useDocumentTitle(`${lesson.title} (coming soon)`)
  // its lists stagger in on scroll triggers too (ComingSoonLesson.tsx)
  useScrollRefresh()
  return (
    <Container size="wide" className="pb-[calc(1.5rem+2vw)] pt-4 sm:pt-6">
      <ComingSoonLessonView course={course} unit={unit} lesson={lesson} />
    </Container>
  )
}
