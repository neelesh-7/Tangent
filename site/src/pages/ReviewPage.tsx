import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { lessonIdFromKey } from '../content'
import { useSearchParams } from 'react-router-dom'
import { buildReviewSet, type ReviewReason, type ReviewRef } from '../engine/api'
import { getLesson, getSkill, lessonPath, type LessonLocation } from '../content/index'
import { getProgress } from '../lib/progress/store'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Container } from '../components/layout/Container'
import { paths } from '../components/course/courseHelpers'
import { BackLink, IntroActions, IntroBlock, StateScreen } from '../components/assessment/introParts'
import { MathText } from '../components/math/MathText'
import { PracticeRunner } from '../components/problem/PracticeRunner'
import { generateEntries } from '../components/problem/problemSet'
import { warmUp } from '../components/problem/warmUp'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { RotateIcon, SparkleIcon, TargetIcon } from '../components/ui/Icon'

/**
 * /review (optional ?lessonId=) — a personalised set built from the learner's own mistakes, plus skills due for spaced review.
 * ?focus=due (the "Review due" card and chip) builds a spaced review of the due skills only.
 * Like practice: on the site's grid, no scroll effects.
 */
export default function ReviewPage() {
  const [params] = useSearchParams()
  const lessonParam = params.get('lessonId')
  const lessonId = lessonParam ? lessonIdFromKey(lessonParam) : undefined
  const focus = params.get('focus') === 'due' ? 'due' : undefined
  const loc = lessonId ? getLesson(lessonId) : undefined
  useDocumentTitle(loc ? `Review: ${loc.lesson.title}` : 'Review your mistakes')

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
  // "New review set" after a due-only review: due skills were just reviewed, so go back to the full set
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
              <Button to={paths.practice(loc.lesson.id)}>Practise this lesson</Button>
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
          ? 'You fixed every mistake on your list and nothing is due for review. Keep it that way with a practice set or a unit test.'
          : 'Your review set is built from your own mistakes, so every learner gets a different one. Do some practice or a unit test, and the questions you miss will show up here with fresh numbers. Skills you’ve learned come back here too when they’re due for a quick review.'}
      </StateScreen>
    )
  }

  const { mistake, due, weak } = groups

  if (started) {
    return (
      <>
        <h1 className="sr-only">{mistake.count || weak.count ? 'Review your mistakes' : 'Spaced review'}</h1>
        <PracticeRunner key={run.id} mode="review" refs={run.refs} lessonId={lessonId ?? null} onRestart={restart} focusOnStart />
      </>
    )
  }

  const n = run.refs.length
  const dueOnly = due.count > 0 && mistake.count === 0 && weak.count === 0
  const title = dueOnly
    ? loc
      ? `Time to review ${loc.lesson.title}`
      : 'Time for a quick review'
    : loc
      ? `Your mistakes in ${loc.lesson.title}`
      : 'Practise your mistakes'

  return (
    <>
      <PageHeader
        // a long word in the narrow label column breaks with a hyphen instead of running into the title
        eyebrow={<span className="hyphens-auto">Personalised review</span>}
        title={title}
        description={
          <p>
            This set of {n} question{n === 1 ? '' : 's'} was built from <em>your</em> answers: the same skills with new numbers.
            {mistake.count ? ' The first ones aim at the exact mistakes you made: get one right and that mistake comes off your list.' : ''}
            {due.count ? ` ${mistake.count || weak.count ? 'Then' : 'It’s'} a quick check on skills you got right a while ago, so they stick.` : ''}
          </p>
        }
        reveal={false}
      />

      {mistake.count || weak.count ? (
        <ReasonGroup reason="mistake" title={mistake.count ? 'From your mistakes' : 'Skills that need another look'} count={mistake.count + weak.count}>
          {mistake.targets.length ? (
            <ul role="list" className="mt-5 border-t border-line">
              {mistake.targets.map((t) => (
                <li key={t.key} className="border-b border-line py-3.5 text-body text-ink">
                  <span className="block max-w-[62ch] font-medium">
                    <MathText source={t.label} />
                  </span>
                  {t.skillTitle ? <span className="block text-muted">{t.skillTitle}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <SkillChips skills={[...mistake.skills, ...weak.skills]} />
        </ReasonGroup>
      ) : null}

      {due.count ? (
        <ReasonGroup
          reason="due"
          title="Due for review"
          count={due.count}
          lead="You got these right before. Answering them again now, spaced out over days, is what makes them stick."
        >
          <SkillChips skills={due.skills} />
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
function ReasonGroup({ reason, title, count, lead, children }: { reason: ReviewReason; title: string; count: number; lead?: ReactNode; children: ReactNode }) {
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
      lead={lead}
    >
      {children}
    </IntroBlock>
  )
}

/** The skills in a group, as outline chips (labels, not links). */
function SkillChips({ skills }: { skills: string[] }) {
  const unique = [...new Set(skills)]
  if (unique.length === 0) return null
  return (
    <ul role="list" className="mt-5 flex flex-wrap gap-2">
      {unique.map((s) => (
        <li key={s} className="rounded-full border border-field px-3.5 py-1.5 text-body text-ink">
          {s}
        </li>
      ))}
    </ul>
  )
}

interface ReasonSummary {
  count: number
  /** targeted misconceptions (labels from the generated problems) */
  targets: { key: string; label: string; skillTitle?: string }[]
  skills: string[]
}

/** Per reason: how many questions, the misconceptions targeted and the skills involved. */
function describeSet(refs: ReviewRef[]): Record<ReviewReason, ReasonSummary> {
  const out: Record<ReviewReason, ReasonSummary> = {
    mistake: { count: 0, targets: [], skills: [] },
    due: { count: 0, targets: [], skills: [] },
    weak: { count: 0, targets: [], skills: [] },
  }
  const { entries } = generateEntries(refs)
  const seen = new Set<string>()
  for (const { ref, problem } of entries) {
    const reason: ReviewReason = (ref as Partial<ReviewRef>).reason ?? 'mistake'
    const group = out[reason]
    group.count += 1
    const title = getSkill(ref.skillId)?.title
    if (title && !group.skills.includes(title)) group.skills.push(title)
    const id = ref.targetMisconception
    if (!id) continue
    const key = `${ref.skillId}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    const m = problem.parts.flatMap((p) => p.misconceptions).find((x) => x.id === id)
    if (m) group.targets.push({ key, label: m.label, skillTitle: title })
  }
  return out
}
