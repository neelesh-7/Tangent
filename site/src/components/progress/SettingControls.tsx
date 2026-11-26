// Small form controls for the Settings page: a segmented single choice and an on/off switch row.
import { useId, type ReactNode } from 'react'
import { cx } from './styles'

export interface Choice<T extends string> {
  value: T
  label: string
}

/**
 * A labelled group of radio buttons shown as a segmented control. Native
 * radios, so arrow keys, labels and screen readers behave as expected.
 */
export function ChoiceGroup<T extends string>({
  legend,
  description,
  value,
  choices,
  onChange,
  name,
}: {
  legend: string
  description?: ReactNode
  value: T
  choices: readonly Choice<T>[]
  onChange: (value: T) => void
  name?: string
}) {
  const auto = useId()
  const group = name ?? auto
  const descId = `${group}-desc`
  return (
    <fieldset className="min-w-0" aria-describedby={description ? descId : undefined}>
      <legend className="text-sm font-semibold text-ink">{legend}</legend>
      {description ? (
        <p id={descId} className="mt-0.5 text-sm text-muted">
          {description}
        </p>
      ) : null}
      <div className="mt-2.5 flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2 p-1">
        {choices.map((c) => {
          const checked = c.value === value
          return (
            <label
              key={c.value}
              className={cx(
                'relative inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-semibold whitespace-nowrap transition-colors',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand-500',
                checked ? 'bg-surface text-ink shadow-card ring-1 ring-brand-600 dark:ring-brand-400' : 'text-muted hover:text-ink',
              )}
            >
              <input
                type="radio"
                name={group}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {c.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A row with a label, an explanation and an on/off switch (a native checkbox with role="switch"). */
export function SwitchRow({ label, description, checked, onChange }: { label: string; description?: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {description ? (
          <p id={`${id}-desc`} className="mt-0.5 text-sm text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <span className="relative inline-flex h-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={description ? `${id}-desc` : undefined}
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />
        <span
          aria-hidden="true"
          className={cx(
            'inline-flex h-7 w-12 items-center rounded-full p-0.5 transition-colors motion-reduce:transition-none',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500',
            checked ? 'bg-brand-600 dark:bg-brand-400' : 'bg-line-strong',
          )}
        >
          <span className={cx('size-6 rounded-full bg-surface shadow-card transition-transform motion-reduce:transition-none', checked && 'translate-x-5')} />
        </span>
      </span>
    </div>
  )
}
