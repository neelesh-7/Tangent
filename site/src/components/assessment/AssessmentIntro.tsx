import type { ReactNode } from 'react'
import { formatDuration } from '../course/assessmentInfo'
import { Button } from '../ui/Button'
import { PageHeader } from '../ui/PageHeader'
import { ClockIcon, PencilIcon } from '../ui/Icon'
import { pluralise } from '../problem/format'
import { marksLabel, TEST_INSTRUCTIONS } from '../problem/ontario'
import { keepSeparator, keepTogether } from './copy'
import { BackLink, IntroActions, IntroBlock, IntroError, IntroFacts, IntroLinks, IntroList, IntroNotice, WIDE_COLUMN, WIDE_COLUMN_EDGE, type IntroFact } from './introParts'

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

/**
 * Start screen for a unit test, the exam or a mastery challenge (focus mode, no scroll effects):
 * the title, the facts as rows (time, questions, marks and, on a timed test, the instructions
 * printed at the top of an Ontario test), what it covers, its sections, the rules, then Start.
 */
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
  const facts: IntroFact[] = [
    timed
      ? { key: 't', label: keepTogether(formatDuration(minutes)), title: 'Time limit' }
      : { key: 't', label: aboutMinutes ? keepTogether(`About ${formatDuration(aboutMinutes)}`) : undefined, title: 'Untimed' },
    { key: 'q', label: String(questions), title: questions === 1 ? 'Question' : 'Questions' },
    ...(marks ? [{ key: 'm', label: String(marks), title: 'Marks' }] : []),
    // the header of an Ontario test: how to work, and (in words, for the record) the limit and the total
    ...(timed
      ? [
          {
            key: 'i',
            label: <PencilIcon size={24} className="size-[max(1.125rem,0.8em)]" />,
            title: TEST_INSTRUCTIONS,
            meta: (
              <>
                Time limit: {formatDuration(minutes)}
                {marks ? <> · Total: {marksLabel(marks)}</> : null}
              </>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      {back ? <BackLink to={back.to} className="mt-4">{back.label}</BackLink> : null}
      {notice ? <IntroNotice className="mt-4">{notice}</IntroNotice> : null}
      <PageHeader eyebrow={keepSeparator(eyebrow)} title={title} description={lead} reveal={false} />

      <IntroFacts facts={facts} label={`${eyebrow}: at a glance`} />

      {coverage && coverage.lessons.length ? (
        <IntroBlock heading={coverage.heading}>
          <IntroLinks items={coverage.lessons.map((l) => ({ key: l.id, title: l.title, href: l.href }))} />
          {coverage.note ? <p className="mt-3 max-w-[62ch] text-body text-muted">{coverage.note}</p> : null}
        </IntroBlock>
      ) : null}

      {sections && sections.length ? (
        <IntroBlock heading={sectionsHeading}>
          <ol role="list" className="mt-5 border-t border-line">
            {sections.map((sec) => (
              <li key={sec.key} className={`flex items-baseline gap-3 border-b border-line py-3.5 text-body sm:gap-4 ${sec.nested ? 'pl-6 sm:pl-10' : ''}`}>
                {sec.letter ? (
                  <span aria-hidden="true" className="w-5 shrink-0 font-medium text-muted">
                    {sec.letter}
                  </span>
                ) : null}
                <span className={`min-w-0 flex-1 text-ink ${sec.nested ? '' : 'font-medium'}`}>{sec.title}</span>
                <span className="shrink-0 text-muted max-sm:hidden">{pluralise(sec.questions, 'question')}</span>
                <span className="w-24 shrink-0 text-right font-medium tabular-nums text-ink">{marksLabel(sec.marks)}</span>
              </li>
            ))}
          </ol>
        </IntroBlock>
      ) : null}

      {children ? <div className={WIDE_COLUMN}>{children}</div> : null}

      <IntroBlock heading="Before you start">
        <IntroList items={rules.map((rule) => ({ key: rule, content: rule }))} />
      </IntroBlock>

      {error ? <IntroError className={`mt-8 ${WIDE_COLUMN_EDGE}`}>{error}</IntroError> : null}

      <IntroActions>
        <Button size="lg" onClick={onStart} leading={timed ? <ClockIcon size={18} /> : undefined}>
          {startLabel}
        </Button>
        {secondary}
      </IntroActions>
    </>
  )
}
