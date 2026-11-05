import { Link } from 'react-router-dom'
import { cx } from '../ui/cx'

export interface Crumb {
  label: string
  /** where the crumb goes; the last crumb (the page you're on) is never a link */
  to?: string
}

/**
 * The one line of small text at the top of a page that says where you are:
 * "Lessons › 2. The Power Rule › Practice". Every crumb but the last is a link; a long
 * crumb shortens with an ellipsis so the trail stays on one line on a phone.
 */
export function Breadcrumb({ items, className }: { items: readonly Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cx('min-w-0 text-sm', className)}>
      <ol className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
        {items.map((crumb, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${i}:${crumb.label}`} className={cx('flex min-w-0 items-center gap-1.5', i === 0 && 'shrink-0')}>
              {i > 0 ? (
                <span aria-hidden="true" className="shrink-0 text-faint">
                  ›
                </span>
              ) : null}
              {crumb.to && !last ? (
                <Link
                  to={crumb.to}
                  className="inline-flex min-h-8 min-w-0 items-center rounded-md font-semibold text-brand-ink underline-offset-4 hover:underline pointer-coarse:min-h-11"
                >
                  <span className="truncate">{crumb.label}</span>
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="truncate text-muted">
                  {crumb.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
