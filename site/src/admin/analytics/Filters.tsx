/**
 * The one row of filters above every analytics tab: the date range (presets first, then a custom
 * range), the unit, a lesson to open, and on the lesson and test tabs whose figures to show
 * (anonymous counts from everyone, or exact figures from account holders). Changing a filter
 * changes the address, so a view can be bookmarked.
 */
import { useId, useState } from 'react'
import { buttonClass, cx } from '../../components/progress/styles'
import { SMALL_TARGET } from '../../components/ui/buttonClasses'
import { fmtDay } from './chartMath'
import { MAX_RANGE_DAYS, PRESETS, lessonName, presetRange, spanDays, unitName, type Filters, type Outline, type Preset } from './model'

/**
 * The selects and date fields: 44 px tall at any pointer, like the kit's inputClass (a native field
 * can't take an invisible larger target), a form-field border (3:1), and on keyboard focus the white
 * outline around it. No focus:outline-none: in Tailwind v4 it sets the outline's style to none, and
 * the focus-visible width alone then draws nothing.
 */
const selectClass =
  'min-h-11 max-w-full rounded-lg border border-field bg-surface px-2.5 text-sm text-ink ' +
  'focus:border-brand-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-solid focus-visible:outline-brand-500'

/**
 * A choice in a group (the date range, whose figures): the chosen one is a white pill (a filled shape,
 * 5:1 or more against the panel in both themes, contrast.test.ts) besides aria-pressed or aria-checked;
 * the others are plain words with a tint under the pointer. Drawn 36 px tall for a mouse with a 44 px
 * target (the kit's SMALL_TARGET, an invisible ::before reaching 4 px past each edge), 44 px itself on
 * touch screens; so a group's wrapped rows stand 8 px apart with a mouse (choiceGroupClass), and the
 * targets never overlap.
 */
const choiceClass = 'relative min-h-9 min-w-9 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-full px-3 text-sm font-medium transition-colors'
const choiceGroupClass = 'flex flex-wrap gap-x-1 gap-y-2 pointer-coarse:gap-y-1'

export function FilterBar({
  filters,
  today,
  o,
  showSource,
  onChange,
  onOpenLesson,
  updated,
  onRefresh,
  loading,
}: {
  filters: Filters
  today: string
  o: Outline
  showSource: boolean
  onChange: (f: Filters) => void
  onOpenLesson: (slug: string) => void
  /** "Updated 3 min ago", or null before the first answer */
  updated: string | null
  onRefresh: () => void
  loading: boolean
}) {
  const ids = { from: useId(), to: useId(), unit: useId(), lesson: useId() }
  // the page remounts this bar when the range changes, so these start from the current filters
  const [custom, setCustom] = useState({ from: filters.from, to: filters.to })
  const [showCustom, setShowCustom] = useState(filters.preset === 'custom')

  const pick = (preset: Preset) => {
    if (preset === 'custom') {
      setShowCustom(true)
      return
    }
    setShowCustom(false)
    onChange({ ...filters, preset, ...presetRange(preset, today) })
  }
  const n = spanDays(custom.from, custom.to)
  const customOk = n >= 1 && n <= MAX_RANGE_DAYS && custom.to <= today

  return (
    <div className="space-y-3 rounded-card border border-line bg-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Date range" className={choiceGroupClass}>
          {PRESETS.map((p) => {
            const active = p.id === 'custom' ? showCustom : !showCustom && filters.preset === p.id
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => pick(p.id)}
                className={cx(choiceClass, SMALL_TARGET, active ? 'bg-brand-600 text-on-brand' : 'text-ink hover:bg-surface-2')}
              >
                {p.label}
              </button>
            )
          })}
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm text-muted">
          {updated ? <span>{updated}</span> : null}
          <button type="button" className={buttonClass('secondary', 'sm')} onClick={onRefresh} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {showCustom ? (
        <form
          className="flex flex-wrap items-center gap-2 border-t border-line pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (customOk) onChange({ ...filters, preset: 'custom', from: custom.from, to: custom.to })
          }}
        >
          <label htmlFor={ids.from} className="text-sm text-muted">
            From
            <input
              id={ids.from}
              type="date"
              className={cx(selectClass, 'ml-2')}
              value={custom.from}
              max={today}
              onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
            />
          </label>
          <label htmlFor={ids.to} className="text-sm text-muted">
            to
            <input
              id={ids.to}
              type="date"
              className={cx(selectClass, 'ml-2')}
              value={custom.to}
              max={today}
              onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
            />
          </label>
          <button type="submit" className={buttonClass('primary', 'sm')} disabled={!customOk}>
            Show these days
          </button>
          {!customOk ? <span className="text-sm text-danger">Pick 1 to {MAX_RANGE_DAYS} days, ending today at the latest.</span> : null}
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="text-muted">
          {filters.from === filters.to ? fmtDay(filters.from, true) : `${fmtDay(filters.from, true)} to ${fmtDay(filters.to, true)}`} · Eastern time
        </span>
        <label htmlFor={ids.unit} className="flex w-full min-w-0 items-center gap-2 text-muted sm:w-auto">
          Unit
          <select
            id={ids.unit}
            className={cx(selectClass, 'min-w-0 flex-1 sm:w-72 sm:flex-none')}
            value={filters.unit ?? ''}
            onChange={(e) => onChange({ ...filters, unit: e.target.value || null })}
          >
            <option value="">All units</option>
            {o.units.map((u) => (
              <option key={u.id} value={u.id}>
                {unitName(u)}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={ids.lesson} className="flex w-full min-w-0 items-center gap-2 text-muted sm:w-auto">
          Lesson
          <select
            id={ids.lesson}
            className={cx(selectClass, 'min-w-0 flex-1 sm:w-72 sm:flex-none')}
            value=""
            onChange={(e) => {
              if (e.target.value) onOpenLesson(e.target.value)
            }}
          >
            <option value="">Open a lesson…</option>
            {o.units
              .filter((u) => !filters.unit || u.id === filters.unit)
              .map((u) => (
                <optgroup key={u.id} label={unitName(u)}>
                  {u.lessons.map((l) => (
                    <option key={l.id} value={l.slug}>
                      {lessonName(l)}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
        </label>
        {showSource ? (
          <div role="radiogroup" aria-label="Whose figures" className={choiceGroupClass}>
            {(
              [
                ['everyone', 'Everyone (anonymous counts)'],
                ['accounts', 'Account holders (exact)'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filters.source === value}
                onClick={() => onChange({ ...filters, source: value })}
                className={cx(choiceClass, SMALL_TARGET, filters.source === value ? 'bg-brand-600 text-on-brand' : 'text-ink hover:bg-surface-2')}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
