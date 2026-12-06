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
 * Notes · Transcript. They look like the UI kit's Tabs in its line variant (a
 * white underline under the chosen tab), but every panel element stays mounted
 * (hidden), and so does whatever the page put in it, so a revealed example, a
 * check or the transcript's scroll position survive switching tabs (the kit's
 * Tabs renders only the open panel). The page decides when a panel's body is
 * built: LessonPage passes null for a tab until it is first opened, so a
 * hidden panel can be empty.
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
      {/* the list scrolls inside a wrapper with 4 px of room on every side (the negative margin keeps the
          layout): a scroll box clips at its padding edge, which would cut the focus outline and the half
          of the chosen tab's underline that sits on the list's own line (as in ui/Tabs) */}
      <div className="no-scrollbar -m-1 overflow-x-auto p-1">
        <div role="tablist" aria-label={label} className="flex w-max min-w-full gap-6 border-b border-line">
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
                  // 44 px tall; the chosen tab shows its state with a white underline (ui/Tabs, line variant)
                  '-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-0.5 pb-2 pt-1 text-base font-medium transition-colors',
                  selected ? 'border-brand-600 text-ink' : 'border-transparent text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {tab.label}
                {tab.count !== undefined ? <span className="hidden text-xs font-medium tabular-nums text-faint sm:inline">{tab.count}</span> : null}
              </button>
            )
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-6"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  )
}
