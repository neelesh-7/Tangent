/**
 * Board examples for SymPy (check_answers.py --job): what was written on the board as the answer,
 * next to the function it came from. The worker checks them while it processes the recording and
 * again as it publishes (the intro says which is still to come); the results of the last run are
 * listed under the form.
 */
import { useId, useMemo, useState, type ReactNode } from 'react'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { CheckIcon, XIcon } from '../components/ui/Icon'
import { MAX_PAIRS, MAX_PAIR_STRING, draftFromPair, emptyPairDraft, pairsFromDrafts, samePairs, type PairDraft } from './edit'
import { ErrorList, Notice } from './parts'
import type { JobChecks } from './report'
import type { Pair, PairKind } from './types'

const KINDS: { value: PairKind; label: string }[] = [
  { value: 'derivative', label: 'Derivative of f' },
  { value: 'value', label: 'Value of f at a point' },
  { value: 'equal', label: 'Same expression as f' },
]

// the kit's field (44 px tall, the white focus outline), a little tighter inside
const small = cx(inputClass, 'px-2.5 text-sm')

export function AnswersForm({
  initial,
  editable,
  lockedWhy,
  checks,
  missingWhy = null,
  checkText = null,
  onSave,
}: {
  initial: Pair[]
  editable: boolean
  /** while not editable, why (lockedReason in jobs.ts): the start of the notice */
  lockedWhy: string
  checks: JobChecks | null
  /** with no SymPy results, why the worker won't make any (missingWhy in jobStatusText.ts); null while it still may */
  missingWhy?: string | null
  /** when the worker checks the examples (answersCheckText in jobStatusText.ts); null for a job it won't check again */
  checkText?: string | null
  onSave: (pairs: Pair[]) => Promise<void>
}) {
  const id = useId()
  const [saved, setSaved] = useState<Pair[]>(initial)
  const [rows, setRows] = useState<PairDraft[]>(() => (initial.length > 0 ? initial.map(draftFromPair) : [emptyPairDraft()]))
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const parsed = useMemo(() => pairsFromDrafts(rows), [rows])
  const dirty = parsed.pairs === null || !samePairs(parsed.pairs, saved)

  const update = (i: number, patch: Partial<PairDraft>) => {
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)))
    setMessage(null)
  }

  const save = async () => {
    const result = pairsFromDrafts(rows)
    if (result.pairs === null) {
      setErrors(result.errors)
      return
    }
    setErrors([])
    setBusy(true)
    try {
      await onSave(result.pairs)
      setSaved(result.pairs)
      setMessage(`Saved ${result.pairs.length} example${result.pairs.length === 1 ? '' : 's'}.`)
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Saving failed.'])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-body text-muted">
        One row per board answer, in SymPy syntax: <code className="font-mono">x**2</code> or <code className="font-mono">x^2</code>,{' '}
        <code className="font-mono">3*x</code>, <code className="font-mono">e**x</code>, <code className="font-mono">ln(x)</code>,{' '}
        <code className="font-mono">sqrt(x)</code>, <code className="font-mono">sin(x)</code>. Write <code className="font-mono">x*sin(x)</code>, not{' '}
        <code className="font-mono">xsin(x)</code>. Single letters other than the variable are constants.{checkText ? ` ${checkText}` : null}
      </p>
      {!editable ? <Notice>{lockedWhy}, so its examples can't change.</Notice> : null}

      <ol className="space-y-3">
        {rows.map((r, i) => (
          <li key={i} className="rounded-xl border border-line bg-surface-2 p-3 sm:p-4">
            <fieldset disabled={!editable || busy} className="grid gap-2 sm:grid-cols-12">
              <legend className="sr-only">Example {i + 1}</legend>
              <Cell label="Label" id={`${id}-${i}-label`} className="sm:col-span-4">
                <input
                  id={`${id}-${i}-label`}
                  className={small}
                  value={r.label}
                  maxLength={MAX_PAIR_STRING}
                  placeholder="Example 1 h'(x)"
                  onChange={(e) => update(i, { label: e.target.value })}
                />
              </Cell>
              <Cell label="Check" id={`${id}-${i}-kind`} className="sm:col-span-4">
                <select id={`${id}-${i}-kind`} className={small} value={r.kind} onChange={(e) => update(i, { kind: e.target.value as PairKind })}>
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Cell>
              <Cell label="Variable" id={`${id}-${i}-var`} className="sm:col-span-2">
                <input
                  id={`${id}-${i}-var`}
                  className={cx(small, 'font-mono')}
                  value={r.var}
                  maxLength={1}
                  onChange={(e) => update(i, { var: e.target.value })}
                />
              </Cell>
              {r.kind === 'derivative' ? (
                <Cell label="Order" id={`${id}-${i}-order`} className="sm:col-span-2">
                  <input
                    id={`${id}-${i}-order`}
                    className={cx(small, 'font-mono')}
                    value={r.order}
                    inputMode="numeric"
                    placeholder="1"
                    maxLength={1}
                    onChange={(e) => update(i, { order: e.target.value })}
                  />
                </Cell>
              ) : (
                <div className="hidden sm:col-span-2 sm:block" />
              )}
              <Cell label="f" id={`${id}-${i}-f`} className="sm:col-span-5">
                <input
                  id={`${id}-${i}-f`}
                  className={cx(small, 'font-mono')}
                  value={r.f}
                  maxLength={MAX_PAIR_STRING}
                  spellCheck={false}
                  placeholder="(2*x + 1)/(x**2 - 3)"
                  onChange={(e) => update(i, { f: e.target.value })}
                />
              </Cell>
              <Cell label="Answer on the board" id={`${id}-${i}-answer`} className="sm:col-span-5">
                <input
                  id={`${id}-${i}-answer`}
                  className={cx(small, 'font-mono')}
                  value={r.answer}
                  maxLength={MAX_PAIR_STRING}
                  spellCheck={false}
                  onChange={(e) => update(i, { answer: e.target.value })}
                />
              </Cell>
              <Cell label="At" id={`${id}-${i}-at`} className="sm:col-span-2">
                <input
                  id={`${id}-${i}-at`}
                  className={cx(small, 'font-mono')}
                  value={r.at}
                  maxLength={MAX_PAIR_STRING}
                  spellCheck={false}
                  placeholder={r.kind === 'equal' ? '' : 'optional'}
                  disabled={r.kind === 'equal'}
                  onChange={(e) => update(i, { at: e.target.value })}
                />
              </Cell>
              <label className="flex min-h-11 items-center gap-2 text-sm text-ink sm:col-span-12">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
                  checked={r.positive}
                  onChange={(e) => update(i, { positive: e.target.checked })}
                />
                Treat {r.var.trim() || 'x'} as positive (for ln and roots)
              </label>
            </fieldset>
            {editable ? (
              <button
                type="button"
                className={buttonClass('danger-outline', 'sm', 'mt-2')}
                disabled={busy}
                onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, k) => k !== i) : [emptyPairDraft()]))}
              >
                Remove example {i + 1}
              </button>
            ) : null}
          </li>
        ))}
      </ol>

      <ErrorList errors={errors} />
      {message && !dirty ? <Notice tone="success">{message}</Notice> : null}

      {editable ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            disabled={busy || rows.length >= MAX_PAIRS}
            onClick={() => setRows((rs) => [...rs, emptyPairDraft()])}
          >
            Add example
          </button>
          <button type="button" className={buttonClass('primary', 'sm')} disabled={busy || !dirty} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save examples'}
          </button>
          {dirty ? <span className="text-sm text-warning">Unsaved changes</span> : null}
        </div>
      ) : null}

      <CheckResults checks={checks} missingWhy={missingWhy} />
    </div>
  )
}

function Cell({ label, id, className, children }: { label: string; id: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  )
}

function CheckResults({ checks, missingWhy }: { checks: JobChecks | null; missingWhy: string | null }) {
  if (!checks)
    return (
      <p className="text-body text-muted">
        {missingWhy === null ? 'No SymPy results yet: they appear once the worker has processed the recording.' : `No SymPy results: ${missingWhy}.`}
      </p>
    )
  return (
    <div className="space-y-2">
      <h3 className="text-body font-medium text-ink">
        SymPy results from the last pipeline run: {checks.passed} passed, {checks.failed} failed
      </h3>
      {checks.error ? <Notice tone="error">The checker could not run: {checks.error}</Notice> : null}
      {checks.checks.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  Example
                </th>
                <th scope="col" className="px-3 py-1.5 font-medium">
                  Result
                </th>
                <th scope="col" className="px-3 py-1.5 font-medium">
                  Board answer
                </th>
                <th scope="col" className="px-3 py-1.5 font-medium">
                  SymPy expects
                </th>
              </tr>
            </thead>
            <tbody>
              {checks.checks.map((c) => (
                <tr key={c.index} className="border-b border-line align-top last:border-b-0">
                  <td className="py-3 pr-3">{c.label}</td>
                  <td className={cx('px-3 py-3 font-medium', c.ok ? 'text-success' : 'text-danger')}>
                    {/* the word and its icon carry the result, not the colour alone */}
                    <span className="inline-flex items-center gap-1">
                      {c.ok ? <CheckIcon size={16} className="shrink-0" /> : <XIcon size={16} className="shrink-0" />}
                      {c.ok ? 'Passed' : 'Failed'}
                    </span>
                    {c.how ? <span className="block text-xs font-normal text-muted">{c.how}</span> : null}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs">{c.answer ?? '-'}</td>
                  <td className="px-3 py-3 font-mono text-xs">
                    {c.expected ?? '-'}
                    {!c.ok && c.message ? <span className="mt-1 block font-sans text-danger">{c.message}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
