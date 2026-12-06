import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { lessonIdFromKey } from '../content'
import { useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ReviewReason, type ReviewRef } from '../engine/api'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { paths } from '../components/course/courseHelpers'
import { BackLink, IntroActions, IntroBlock, StateScreen } from '../components/assessment/introParts'
import { MathText } from '../components/math/MathText'
import { numberedLessonTitle } from '../components/progress/names'
import { inCourseOrder, reviewLessonOf, reviewSetLessons } from '../components/progress/reviewCount'
import { reviewSetKind, reviewTitles } from '../components/progress/reviewTitles'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { generateEntries } from '../components/problem/problemSet'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { RotateIcon, SparkleIcon, TargetIcon } from '../components/ui/Icon'
import { useSlugRedirect } from './slugRedirect'

/**
 * /review (optional ?lessonId=): a personalized set built from the learner's own mistakes, plus
 * questions due for spaced review (like ones answered right a while ago). ?focus=due (the "Review
 * due" row and chip) builds the spaced review only. The page speaks of questions and lessons only
 * (owner, Nov 28: no skills anywhere) and says no more than a learner needs to start: each group's
 * question count, the exact mistakes the set aims at (with their lessons), the lessons it draws on
 * (in course order, the same list as My progress's "Review due" row) and the Start button (owner:
 * no explanatory paragraph). Like practice: on the site's grid, no scroll effects. An old link with
 * a lesson id in ?lessonId= moves to the slug address (useSlugRedirect).
 */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonParam = params.get('lessonId')
  const lessonId = lessonParam ? lessonIdFromKey(lessonParam) : undefined
  const focus = params.get('focus') === 'due' ? 'due' : undefined
  const loc = lessonId ? getLesson(lessonId) : undefined
  const redirect = useSlugRedirect(undefined, { lessonId: 'lesson' })
  if (redirect) return redirect

  return (
    <Container className="pb-[calc(3rem+4vw)]">
      {loc ? (
        <BackLink to={lessonPath(loc.lesson.id)} className="mt-4">
          {loc.lesson.title}
        </BackLink>
      ) : null}
      {/* a new ?lessonId= means a different set */}
      <ReviewScreen key={`${lessonId ?? 'all'}|${focus ?? ''}`} lessonId={loc ? loc.lesson.id : undefined} loc={loc} focus={focus} />
    </Container>
  )
}

interface ReviewRun {
  id: number
  refs: ReviewRef[]
}

function buildRun(lessonId: string | undefined, id: number, focus?: 'due'): ReviewRun {
  // Built from a snapshot, ONCE per run: answering questions mustn't reshuffle the set mid-way.
  return { id, refs: buildReviewSet(getProgress(), { lessonId, focus }) }
}

/** The review flow for one scope (a lesson, or everything). Exported for the dev harness. */
export function ReviewScreen({ lessonId, loc, focus }: { lessonId: string | undefined; loc: LessonLocation | undefined; focus?: 'due' }) {
  const [run, setRun] = useState<ReviewRun>(() => buildRun(lessonId, 1, focus))
  const [started, setStarted] = useState(false)
  useEffect(() => warmUp(), [])

  const groups = useMemo(() => describeSet(run.refs), [run.refs])
  const { mistake, due, weak } = groups
  const titles = reviewTitles(reviewSetKind({ mistake: mistake.count, due: due.count, weak: weak.count }), loc?.lesson.title)
  // the tab follows the set: "New review set" after a due-only review may bring a set of another kind
  useDocumentTitle(run.refs.length === 0 ? (loc ? `Review: ${loc.lesson.title}` : 'Review') : titles.tab)
  // "New review set" after a due-only review: the due questions were just answered, so go back to the full set
  const restart = () => setRun((prev) => buildRun(lessonId, prev.id + 1))

  if (run.refs.length === 0) {
    const cleared = run.id > 1
    return (
      <StateScreen
        level={1}
        icon={<TargetIcon size={22} />}
        title={cleared ? 'You’re all caught up' : loc ? 'Nothing to review in this lesson yet' : 'Nothing to review yet'}
        actions={
          loc ? (
            <>
              <Button to={paths.practice(loc.lesson.id)}>Practice this lesson</Button>
              <Button to={lessonPath(loc.lesson.id)} variant="secondary">
                Back to lesson
              </Button>
            </>
          ) : (
            <Button to={paths.units()}>All units</Button>
          )
        }
      >
        {cleared
          ? 'No mistakes left and nothing due for review.'
          : loc
            ? 'Do this lesson’s practice first.'
            : 'Do some practice or a unit test first.'}
      </StateScreen>
    )
  }

  if (started) {
    return (
      <>
        <h1 className="sr-only">{titles.heading}</h1>
        <PracticeRunner key={run.id} mode="review" refs={run.refs} lessonId={lessonId ?? null} onRestart={restart} focusOnStart />
      </>
    )
  }

  return (
    <>
      <PageHeader
        // a long word in the narrow label column breaks with a hyphen instead of running into the title
        eyebrow={<span className="hyphens-auto">Personalized review</span>}
        title={titles.heading}
        reveal={false}
      />

      {mistake.count || weak.count ? (
        <ReasonGroup reason="mistake" title={mistake.count ? 'From your mistakes' : 'From your practice'} count={mistake.count + weak.count}>
          <MistakeRows targets={mistake.targets} lessonId={lessonId} />
          <LessonChips lessonIds={[...mistake.lessons, ...weak.lessons]} />
        </ReasonGroup>
      ) : null}

      {due.count ? (
        <ReasonGroup reason="due" title="Due for review" count={due.count}>
          <LessonChips lessonIds={due.lessons} />
        </ReasonGroup>
      ) : null}

      <IntroActions>
        <Button size="lg" onClick={() => setStarted(true)} leading={<SparkleIcon size={18} />}>
          Start review
        </Button>
      </IntroActions>
    </>
  )
}

/** One reason the set was built (mistakes, due for review): a medium heading with its icon and question count, in the wide column. */
function ReasonGroup({ reason, title, count, children }: { reason: ReviewReason; title: string; count: number; children: ReactNode }) {
  const Icon = reason === 'due' ? RotateIcon : TargetIcon
  return (
    <IntroBlock
      icon={<Icon size={24} />}
      // one run of text, with a no-break space before the " · ", so a wrapped line never starts with the dot
      heading={
        <span>
          {title}
          {' '}
          <span className="text-muted">
            · {count} question{count === 1 ? '' : 's'}
          </span>
        </span>
      }
    >
      {children}
    </IntroBlock>
  )
}

/**
 * The exact mistakes the set aims at, one compact row each between 1 px lines: the mistake (with
 * its math) and, under it or beside it from 1280 px up, the lesson it is from (left out in a review
 * of that one lesson, whose title already names it).
 */
function MistakeRows({ targets, lessonId }: { targets: MistakeTarget[]; lessonId: string | undefined }) {
  if (targets.length === 0) return null
  return (
    <ul role="list" aria-label="The mistakes it aims at" className="mt-5 border-t border-line">
      {targets.map((t) => (
        <li key={t.key} className="border-b border-line py-3 text-body xl:grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-baseline xl:gap-x-col-gap">
          {/* a formula never splits across lines (KaTeX would break after its + or =) */}
          <span className="block max-w-[62ch] font-medium text-ink [&_.katex]:whitespace-nowrap">
            <MathText source={t.label} />
          </span>
          {t.lessonId && t.lessonId !== lessonId ? <span className="mt-0.5 block text-muted xl:mt-0">{numberedLessonTitle(t.lessonId)}</span> : null}
        </li>
      ))}
    </ul>
  )
}

/** The lessons a group's questions come from, in course order, as outline chips (labels, not links). */
function LessonChips({ lessonIds }: { lessonIds: string[] }) {
  const ordered = inCourseOrder(lessonIds)
  if (ordered.length === 0) return null
  return (
    <ul role="list" aria-label="From these lessons" className="mt-5 flex flex-wrap gap-2">
      {ordered.map((id) => (
        <li key={id} className="rounded-full border border-field px-3.5 py-1.5 text-body text-ink">
          {numberedLessonTitle(id)}
        </li>
      ))}
    </ul>
  )
}

/** A mistake the set aims at: its label from the generated question (markdown with math) and the lesson it is from. */
interface MistakeTarget {
  key: string
  label: string
  lessonId: string | null
}

interface ReasonSummary {
  count: number
  /** the mistakes its questions aim at, each once, grouped by lesson in course order (mistakes only) */
  targets: MistakeTarget[]
  /** the lessons the questions come from (ids, in course order): the same source as My progress's "Review due" row */
  lessons: string[]
}

/** Per reason: how many questions (those that could be built, as the runner shows them), the mistakes they aim at and their lessons. */
function describeSet(refs: ReviewRef[]): Record<ReviewReason, ReasonSummary> {
  const built: Record<ReviewReason, ReviewRef[]> = { mistake: [], due: [], weak: [] }
  const targets: MistakeTarget[] = []
  const seen = new Set<string>()
  for (const { ref, problem } of generateEntries(refs).entries) {
    const reason: ReviewReason = (ref as Partial<ReviewRef>).reason ?? 'mistake'
    built[reason].push(ref as ReviewRef)
    const id = ref.targetMisconception
    if (reason !== 'mistake' || !id) continue
    const key = `${ref.skillId}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    const m = problem.parts.flatMap((p) => p.misconceptions).find((x) => x.id === id)
    if (m) targets.push({ key, label: m.label, lessonId: reviewLessonOf(ref.skillId) })
  }
  // grouped by lesson in course order, like the chips under them (the stable sort keeps the set's order within a lesson)
  const order = inCourseOrder(targets.map((t) => t.lessonId))
  const rank = (t: MistakeTarget) => {
    const at = t.lessonId ? order.indexOf(t.lessonId) : -1
    return at < 0 ? order.length : at
  }
  targets.sort((a, b) => rank(a) - rank(b))
  const summary = (list: ReviewRef[], aims: MistakeTarget[] = []): ReasonSummary => ({ count: list.length, targets: aims, lessons: reviewSetLessons(list) })
  return { mistake: summary(built.mistake, targets), due: summary(built.due), weak: summary(built.weak) }
}
