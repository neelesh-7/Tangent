// Small form controls for the Settings page: a single choice as a row of pills, and an on/off switch row.
import { useId, type ReactNode } from 'react'
import { CheckIcon } from './icons'
import { cx } from './styles'

export interface Choice<T extends string> {
  value: T
  label: string
}

/**
 * A labelled group of radio buttons shown as a row of pills, 44 px tall: the chosen one is a white
 * pill (the site's button look) with a tick, so the choice shows by shape as well as colour; the
 * others are outlined in the form-field colour (3:1 on the page). Native radios, so arrow keys,
 * labels and screen readers behave as expected; the pill around a focused radio draws the outline.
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
      {/* floated, so the legend sits inside the fieldset's padding like any first line (a plain
          legend sits on the border, above a row's top padding) */}
      <legend className="float-left w-full text-body font-medium text-ink">{legend}</legend>
      {description ? (
        <p id={descId} className="clear-left max-w-[62ch] pt-1 text-body text-muted">
          {description}
        </p>
      ) : null}
      <div className="clear-left flex flex-wrap gap-2 pt-4">
        {choices.map((c) => {
          const checked = c.value === value
          return (
            <label
              key={c.value}
              className={cx(
                'relative inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-center text-body font-medium whitespace-nowrap transition-colors',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
                checked ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-field text-ink hover:bg-brand-50',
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
              {checked ? <CheckIcon size={16} /> : null}
              {c.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * A row with a label, an explanation and an on/off switch (a native checkbox with role="switch").
 * On: a filled track (white in grey, mid grey in graphite). Off: an outlined track in the
 * form-field colour, so the switch's edge shows at 3:1 either way; the thumb carries the same
 * outline so it shows on the empty track too.
 */
export function SwitchRow({ label, description, checked, onChange }: { label: string; description?: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="min-w-0">
        <label htmlFor={id} className="text-body font-medium text-ink">
          {label}
        </label>
        {description ? (
          <p id={`${id}-desc`} className="mt-1 max-w-[62ch] text-body text-muted">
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
            checked ? 'bg-brand-600 dark:bg-brand-400' : SWITCH_OFF,
          )}
        >
          <span className={cx('size-6 rounded-full bg-surface shadow-card ring-1 ring-field transition-transform motion-reduce:transition-none', checked && 'translate-x-5')} />
        </span>
      </span>
    </div>
  )
}

/** The off track: no fill, a form-field outline (3:1 or more on the page and both panels). */
export const SWITCH_OFF = 'bg-transparent ring-1 ring-field ring-inset'
