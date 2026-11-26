import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'

export interface TabItem<T extends string = string> {
  id: T
  label: ReactNode
  /** small trailing element in the tab, e.g. a count badge */
  badge?: ReactNode
  panel: ReactNode
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[]
  /** accessible name for the tab list */
  label: string
  /** controlled value */
  value?: T
  /** uncontrolled initial value (defaults to the first tab) */
  defaultValue?: T
  onValueChange?: (value: T) => void
  className?: string
  /** "pill" segmented control or "underline" */
  variant?: 'pill' | 'underline'
}

/**
 * WAI-ARIA tabs with automatic activation: ←/→ move between tabs,
 * Home/End jump to the ends. Only the active tab is in the tab order.
 */
export function Tabs<T extends string = string>({
  tabs,
  label,
  value,
  defaultValue,
  onValueChange,
  className,
  variant = 'pill',
}: TabsProps<T>) {
  const baseId = useId()
  const [inner, setInner] = useState<T | undefined>(defaultValue ?? tabs[0]?.id)
  const active = value ?? inner
  const refs = useRef<Map<T, HTMLButtonElement>>(new Map())

  const select = (id: T, focus = false) => {
    if (value === undefined) setInner(id)
    onValueChange?.(id)
    if (focus) refs.current.get(id)?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next >= 0) {
      e.preventDefault()
      select(tabs[next].id, true)
    }
  }

  const list = (
    <div
      role="tablist"
      aria-label={label}
      className={cx(
        'flex',
        variant === 'pill'
          ? 'no-scrollbar w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface-2 p-1'
          : 'w-max min-w-full gap-6 border-b border-line',
      )}
    >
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
            onClick={() => select(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              // 44 px tall (WCAG 2.5.5); the pill's chosen chip keeps its own ring (formControls.test.ts),
              // the line variant's chosen tab a white underline
              'inline-flex min-h-11 shrink-0 items-center gap-2 font-medium whitespace-nowrap transition-colors',
              variant === 'pill'
                ? cx('rounded-full px-4 text-sm', selected ? 'bg-surface text-ink ring-1 ring-brand-600 dark:ring-brand-400' : 'text-muted hover:text-ink')
                : cx(
                    '-mb-px border-b-2 px-0.5 pb-2 pt-1 text-base',
                    selected ? 'border-brand-600 text-ink' : 'border-transparent text-muted hover:border-line-strong hover:text-ink',
                  ),
            )}
          >
            {tab.label}
            {tab.badge}
          </button>
        )
      })}
    </div>
  )

  return (
    <div className={className}>
      {variant === 'pill' ? (
        list
      ) : (
        // the line list scrolls inside a wrapper with 4 px of room on every side (the negative margin
        // keeps the layout): a scroll box clips at its padding edge, which cut the focus outline (2 px,
        // 2 px out) and the half of the chosen tab's underline that sits on the list's own line
        <div className="no-scrollbar -m-1 overflow-x-auto p-1">{list}</div>
      )}
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          tabIndex={0}
          hidden={tab.id !== active}
          className="mt-4 focus-visible:outline-offset-4"
        >
          {tab.id === active ? tab.panel : null}
        </div>
      ))}
    </div>
  )
}
