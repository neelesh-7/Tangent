import type { ReactNode } from 'react'
import { cx } from './cx'

export interface EmptyStateProps {
  icon?: ReactNode
  title: ReactNode
  children?: ReactNode
  /** buttons or links */
  actions?: ReactNode
  className?: string
  /** heading level for the title; default 2. Use 1 when the empty state is the whole page. */
  level?: 1 | 2 | 3
}

/** Friendly "nothing here yet" panel with an optional call to action: a flat panel, a medium title. */
export function EmptyState({ icon, title, children, actions, className, level = 2 }: EmptyStateProps) {
  const Heading = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
  return (
    <div className={cx('flex flex-col items-center rounded-card border border-line bg-surface px-6 py-12 text-center', className)}>
      {icon ? <div className="mb-5 grid size-12 place-items-center rounded-full border border-line-strong bg-surface-2 text-ink">{icon}</div> : null}
      <Heading className="text-medium text-ink">{title}</Heading>
      {children ? <div className="mt-3 max-w-md text-body text-muted">{children}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{actions}</div> : null}
    </div>
  )
}
