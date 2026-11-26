/**
 * The pieces every start screen shares (practice, review, unit tests, the exam, the mastery
 * challenge), in the homepage's grammar (docs/REDESIGN.md sections 3 and 6): a back link, the
 * PageHeader (eyebrow in the left column, huge title), the facts as rows like the homepage's
 * "Tests and exam" (the value in the left column, what it is in the wide column), then blocks in
 * the wide column, each a medium heading over rows divided by 1 px lines. Focus mode: nothing here
 * moves on scroll.
 */
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../ui/PageHeader'
import { Row, RowArrow, RowList } from '../ui/Rows'
import { cx } from '../ui/cx'
import { AlertIcon, ArrowLeftIcon, InfoIcon } from '../ui/Icon'

/** The wide column from 768 px up (where the PageHeader title starts); full width on phones. */
export const WIDE_COLUMN = 'md:pl-[calc(var(--left-col)+var(--col-gap))]'
/** The same edge as a margin, for a panel whose own padding and border must start there. */
export const WIDE_COLUMN_EDGE = 'md:ml-[calc(var(--left-col)+var(--col-gap))]'

/** The link back to where the learner came from (the lesson, the unit, the course), above the title. */
export function BackLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link
      to={to}
      className={cx(
        '-ml-1 inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm px-1 text-body text-ink underline decoration-1 underline-offset-[0.22em] hover:decoration-2',
        className,
      )}
    >
      <ArrowLeftIcon size={18} className="shrink-0" />
      <span className="min-w-0">{children}</span>
    </Link>
  )
}

/** A short notice above the header ("This test was handed in in another tab."), read out when it appears. */
export function IntroNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={cx('flex items-start gap-3 rounded-card border border-field bg-surface px-4 py-3 text-body text-ink', className)}>
      <InfoIcon size={20} className="mt-0.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/** An error under the facts ("We couldn’t build this test right now…"): an icon and words, never colour alone. */
export function IntroError({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={cx('flex items-start gap-3 rounded-card border border-danger-mark bg-danger-soft px-4 py-3 text-body font-medium text-danger', className)}>
      <AlertIcon size={20} className="mt-0.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

export interface IntroFact {
  key: string
  /** the left column: the value ("45 min", "26"), or an icon */
  label?: ReactNode
  /** what the value is ("Time limit", "Questions") */
  title: ReactNode
  /** a line under the title */
  meta?: ReactNode
}

/** The facts as rows (questions, marks, time, the test's own rules), like the homepage's tests. */
export function IntroFacts({ facts, label, className }: { facts: IntroFact[]; label: string; className?: string }) {
  return (
    <RowList as="ul" aria-label={label} className={className}>
      {facts.map((f) => (
        <Row key={f.key} label={f.label} title={f.title} titleAs="p" meta={f.meta} metaClassName="text-muted" />
      ))}
    </RowList>
  )
}

/** A block in the wide column: a medium heading, an optional line under it, then its rows. */
export function IntroBlock({
  heading,
  icon,
  lead,
  children,
  className,
}: {
  heading: ReactNode
  /** a small icon before the heading */
  icon?: ReactNode
  lead?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cx('mt-[calc(2.25rem+2.5vw)]', WIDE_COLUMN, className)}>
      <h2 id={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-medium text-ink">
        {icon ? <span className="inline-flex shrink-0 [&>svg]:size-[0.8em]">{icon}</span> : null}
        {heading}
      </h2>
      {lead ? <div className="mt-3 max-w-[62ch] text-body text-muted">{lead}</div> : null}
      {children}
    </section>
  )
}

/** Plain rows of text with 1 px lines (rules, notes): no links. */
export function IntroList({ items, className }: { items: { key: string; content: ReactNode }[]; className?: string }) {
  return (
    <ul role="list" className={cx('mt-5 border-t border-line', className)}>
      {items.map((item) => (
        <li key={item.key} className="max-w-full border-b border-line py-3.5 text-body text-ink">
          <div className="max-w-[62ch]">{item.content}</div>
        </li>
      ))}
    </ul>
  )
}

/** Rows that are links (the lessons a test covers, a lesson's skills): the whole row is the link, an arrow on the right. */
export function IntroLinks({ items, className }: { items: { key: string; title: ReactNode; href?: string }[]; className?: string }) {
  return (
    <ul role="list" className={cx('mt-5 border-t border-line', className)}>
      {items.map((item) =>
        item.href ? (
          <li key={item.key} className="border-b border-line">
            <Link
              to={item.href}
              className="group/link flex min-h-12 items-center gap-4 rounded-sm py-3 text-body text-ink hover:underline hover:decoration-1 hover:underline-offset-[0.22em]"
            >
              <span className="min-w-0 flex-1 font-medium">{item.title}</span>
              <RowArrow className="text-[1.25em] group-hover/link:-rotate-45" />
            </Link>
          </li>
        ) : (
          <li key={item.key} className="min-h-12 border-b border-line py-3 text-body font-medium text-ink">
            {item.title}
          </li>
        ),
      )}
    </ul>
  )
}

export interface StateScreenProps {
  icon?: ReactNode
  title: ReactNode
  /** why, and what to do next */
  children?: ReactNode
  /** the buttons: the white pill first */
  actions?: ReactNode
  /** heading level of the title; default 1 (the state is the whole page) */
  level?: 1 | 2 | 3
}

/**
 * A not-found, locked or not-yet state as the whole page ("Nothing to review yet", "Mastery
 * challenge is locked"), in the same grammar as the start screens and the 404: the icon in the left
 * column, the huge title, the reason under it, then the buttons. Same props as ui/EmptyState, so a
 * state can move between the two. Focus mode: the title does not reveal.
 */
export function StateScreen({ icon, title, children, actions, level = 1 }: StateScreenProps) {
  return (
    <PageHeader
      level={level}
      reveal={false}
      eyebrow={
        icon ? (
          <span className="inline-grid size-12 place-items-center rounded-full border border-line-strong bg-surface-2 text-ink">{icon}</span>
        ) : undefined
      }
      title={title}
      description={children ? <div>{children}</div> : undefined}
      actions={actions}
    />
  )
}

/** The buttons at the end of a start screen: Start (the white pill) first. */
export function IntroActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mt-[calc(2.25rem+2.5vw)] flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center', WIDE_COLUMN, className)}>{children}</div>
}
