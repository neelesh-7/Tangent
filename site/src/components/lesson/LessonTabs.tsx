import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from '../ui/cx'

export interface LessonTab<T extends string> {
  id: T
  label: string
  /** small count after the label */
  count?: number
  panel: ReactNode
}

/**
 * WAI-ARIA tabs (automatic activation; ←/→, Home/End) for the lesson's
 * Notes · Transcript · Chapters · Corrections. Unlike the UI kit's Tabs, every
 * panel stays mounted (hidden), so a revealed example, a check or the
 * transcript's scroll position survive switching tabs.
 */
export function LessonTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: readonly LessonTab<T>[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
}) {
  const baseId = useId()
  const refs = useRef(new Map<T, HTMLButtonElement>())
  const active = tabs.some((t) => t.id === value) ? value : tabs[0]?.id

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    const id = tabs[next].id
    onChange(id)
    refs.current.get(id)?.focus()
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label={label} className="no-scrollbar flex gap-5 overflow-x-auto border-b border-line sm:gap-7">
        {tabs.map((tab, i) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={(el) => {
                if (el) refs.current.set(tab.id, el)
                else refs.current.delete(tab.id)
              }}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cx(
                '-mb-px inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 pb-1 text-[0.95rem] font-semibold transition-colors',
                selected ? 'border-brand-600 text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {tab.label}
              {tab.count !== undefined ? <span className="hidden text-xs font-semibold tabular-nums text-faint sm:inline">{tab.count}</span> : null}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-5"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  )
}
