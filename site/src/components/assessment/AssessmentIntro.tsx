import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { AlertIcon, ArrowLeftIcon, BookIcon, ClockIcon, FileIcon, InfoIcon, ListIcon, PencilIcon, StopwatchIcon } from '../ui/Icon'
import { formatMinutes, pluralise } from '../problem/format'
import { marksLabel, TEST_INSTRUCTIONS } from '../problem/ontario'

export interface IntroSectionRow {
  key: string
  /** "A" */
  letter?: string
  title: ReactNode
  questions: number
  marks: number
  /** indent under a part heading */
  nested?: boolean
}

export interface AssessmentIntroProps {
  back?: { to: string; label: string }
  eyebrow: string
  title: string
  /** one or two sentences under the title */
  lead?: ReactNode
  /** e.g. "This test was submitted in another tab." */
  notice?: string | null
  questions: number
  /** total marks (timed tests) */
  marks?: number
  /** time limit in minutes; null = untimed */
  minutes: number | null
  /** "about 8 min" for untimed sets */
  aboutMinutes?: number
  /** the lessons the assessment covers */
  coverage?: { heading: string; lessons: { id: string; title: string; href?: string }[]; note?: ReactNode }
  /** section (and part) breakdown */
  sections?: IntroSectionRow[]
  sectionsHeading?: string
  rules: string[]
  startLabel: string
  onStart: () => void
  /** extra buttons next to Start */
  secondary?: ReactNode
  error?: string | null
  /** extra content above the rules (e.g. best attempt, a note about the time) */
  children?: ReactNode
}

function Tile({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:px-3 max-sm:text-[0.95rem]">
      {icon}
      <span>{children}</span>
    </li>
  )
}

/** Landing card for a unit test, the exam or a mastery challenge: what it covers, how long, how it's marked, then Start. */
export function AssessmentIntro({
  back,
  eyebrow,
  title,
  lead,
  notice,
  questions,
  marks,
  minutes,
  aboutMinutes,
  coverage,
  sections,
  sectionsHeading = 'Sections',
  rules,
  startLabel,
  onStart,
  secondary,
  error,
  children,
}: AssessmentIntroProps) {
  const timed = minutes !== null
  const tiles = [
    <Tile key="q" icon={<ListIcon size={20} className="text-brand-ink" />}>
      <strong className="font-semibold">{questions}</strong> questions
    </Tile>,
    marks ? (
      <Tile key="m" icon={<FileIcon size={20} className="text-brand-ink" />}>
        <strong className="font-semibold">{marks}</strong> marks
      </Tile>
    ) : null,
    <Tile key="t" icon={timed ? <StopwatchIcon size={20} className="text-brand-ink" /> : <ClockIcon size={20} className="text-brand-ink" />}>
      {timed ? (
        <>
          <strong className="font-semibold">{formatMinutes(minutes)}</strong> time limit
        </>
      ) : (
        <>
          {aboutMinutes ? (
            <>
              About <strong className="font-semibold">{formatMinutes(aboutMinutes)}</strong>,{' '}
            </>
          ) : null}
          untimed
        </>
      )}
    </Tile>,
  ].filter(Boolean)

  return (
    <>
      {back ? (
        <Link to={back.to} className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeftIcon size={16} />
          {back.label}
        </Link>
      ) : null}
      {notice ? (
        <p role="status" className="mb-4 flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-[0.98rem] text-ink">
          <InfoIcon size={20} className="shrink-0 text-brand-ink" />
          {notice}
        </p>
      ) : null}
      <Card padding="lg" className="animate-rise motion-reduce:animate-none">
        <p className="text-sm font-bold uppercase tracking-[0.08em] text-brand-ink">{eyebrow}</p>
        <h1 className="mt-2 text-[1.75rem] leading-[1.15] font-extrabold text-ink sm:text-4xl">{title}</h1>
        {lead ? <div className="mt-3 max-w-prose text-[1.05rem] leading-relaxed text-muted">{lead}</div> : null}

        {timed ? (
          // the header of an Ontario test
          <div className="mt-6 rounded-xl border-2 border-ink/75 px-4 py-3.5 sm:px-5">
            <p className="flex items-start gap-2.5 text-[1.05rem] font-semibold text-ink">
              <PencilIcon size={19} className="mt-1 shrink-0 text-brand-ink" />
              {TEST_INSTRUCTIONS}
            </p>
            <p className="mt-1 pl-[1.85rem] text-[0.98rem] text-muted">
              Time limit: <strong className="font-semibold text-ink">{formatMinutes(minutes)}</strong>
              {marks ? (
                <>
                  {' · '}Total: <strong className="font-semibold text-ink">{marksLabel(marks)}</strong>
                </>
              ) : null}
            </p>
          </div>
        ) : null}

        <ul role="list" className={`mt-4 grid gap-2 text-[1.02rem] text-ink sm:gap-3 ${tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {tiles}
        </ul>

        {coverage && coverage.lessons.length ? (
          <div className="mt-6">
            <h2 className="font-sans text-base font-bold text-ink">{coverage.heading}</h2>
            <ul role="list" className="mt-2 space-y-1.5">
              {coverage.lessons.map((l) => (
                <li key={l.id} className="flex items-start gap-2.5 text-[0.98rem] text-ink">
                  <BookIcon size={17} className="mt-1 shrink-0 text-brand-ink" />
                  {l.href ? (
                    <Link to={l.href} className="font-medium underline-offset-4 hover:underline">
                      {l.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{l.title}</span>
                  )}
                </li>
              ))}
            </ul>
            {coverage.note ? <p className="mt-2 text-sm text-muted">{coverage.note}</p> : null}
          </div>
        ) : null}

        {sections && sections.length ? (
          <div className="mt-6">
            <h2 className="font-sans text-base font-bold text-ink">{sectionsHeading}</h2>
            <ol role="list" className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
              {sections.map((sec) => (
                <li key={sec.key} className={`flex items-center gap-3 py-2.5 pr-4 text-[0.98rem] ${sec.nested ? 'pl-8' : 'pl-4'}`}>
                  {sec.letter ? (
                    <span aria-hidden="true" className="w-5 shrink-0 font-bold text-muted">
                      {sec.letter}
                    </span>
                  ) : null}
                  <span className={`min-w-0 flex-1 text-ink ${sec.nested ? '' : 'font-semibold'}`}>{sec.title}</span>
                  <span className="shrink-0 text-sm text-muted max-sm:hidden">{pluralise(sec.questions, 'question')}</span>
                  <span className="w-20 shrink-0 text-right font-semibold tabular-nums text-ink">{marksLabel(sec.marks)}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {children}

        <h2 className="mt-7 font-sans text-base font-bold text-ink">Before you start</h2>
        <ul role="list" className="mt-3 space-y-2.5 text-[1.02rem] leading-relaxed text-muted">
          {rules.map((rule) => (
            <li key={rule} className="flex gap-3">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>

        {error ? (
          <p role="alert" className="mt-6 flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            <AlertIcon size={18} />
            {error}
          </p>
        ) : null}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button size="lg" onClick={onStart} leading={timed ? <ClockIcon size={18} /> : undefined}>
            {startLabel}
          </Button>
          {secondary}
        </div>
      </Card>
    </>
  )
}
