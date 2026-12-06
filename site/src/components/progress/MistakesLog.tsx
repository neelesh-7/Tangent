import { useId, useMemo, useState } from 'react'
import { getLesson } from '../../content'
import { isBlankAttempt } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { plural } from './format'
import { MistakeCard } from './MistakeCard'
import { loggedWrongAnswers, mistakesLogStatus, mistakesToFix } from './mistakesToFix'
import { RowList } from '../ui/Rows'
import { lessonTitle } from './names'
import { buttonClass, cx, inputClass } from './styles'

export const MISTAKES_PAGE_SIZE = 10

/**
 * Every wrong answer, newest first, filterable by lesson, 10 at a time. The ones still to fix carry a
 * "To fix" tag, and the status line counts them: the same count as the tab's badge and the
 * Overview's "Practice my mistakes" row (mistakesToFix.ts).
 */
export function MistakesLog({ state }: { state: ProgressState }) {
  const selectId = useId()
  const statusId = useId()
  const [lessonFilter, setLessonFilter] = useState('all')
  const [shown, setShown] = useState(MISTAKES_PAGE_SIZE)
  const [includeBlank, setIncludeBlank] = useState(false)

  // only skills a lesson teaches (old answers on a skill that was retired or never part of a lesson stay hidden)
  const everything = useMemo(() => loggedWrongAnswers(state), [state])
  const toFix = useMemo(() => mistakesToFix(state), [state])
  const blankCount = useMemo(() => everything.filter(isBlankAttempt).length, [everything])
  // Blank answers (timed-out tests, "Show me how") would bury the real mistakes, so they're opt-in.
  const all = useMemo(
    () => (includeBlank || blankCount === everything.length ? everything : everything.filter((a) => !isBlankAttempt(a))),
    [everything, includeBlank, blankCount],
  )
  const lessons = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of all) counts.set(a.lessonId, (counts.get(a.lessonId) ?? 0) + 1)
    return [...counts.entries()]
      .map(([id, count]) => ({ id, count, order: getLesson(id)?.index ?? Number.MAX_SAFE_INTEGER }))
      .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1))
  }, [all])

  // a filter for a lesson that no longer has mistakes (e.g. after a reset) falls back to all
  const active = lessonFilter !== 'all' && lessons.some((l) => l.id === lessonFilter) ? lessonFilter : 'all'
  const filtered = active === 'all' ? all : all.filter((a) => a.lessonId === active)
  const visible = filtered.slice(0, shown)
  const blankShown = filtered.filter(isBlankAttempt).length
  const status = mistakesLogStatus({
    shown: visible.length,
    mistakes: filtered.length - blankShown,
    blank: blankShown,
    toFix: filtered.filter((a) => toFix.has(a.id)).length,
  })

  if (everything.length === 0) {
    return (
      <p className="border-y border-line py-row-pad text-body text-muted">
        No mistakes logged yet.
      </p>
    )
  }

  return (
    <div>
      {lessons.length > 1 ? (
        <div className="mb-6 max-w-sm">
          <label htmlFor={selectId} className="mb-2 block font-medium text-ink">
            Lesson
          </label>
          <select
            id={selectId}
            value={active}
            onChange={(e) => {
              setLessonFilter(e.target.value)
              setShown(MISTAKES_PAGE_SIZE)
            }}
            aria-describedby={statusId}
            className={cx(inputClass, 'appearance-auto pr-8')}
          >
            <option value="all">All lessons ({all.length})</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {lessonTitle(l.id)} ({l.count})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <RowList as="ul">
        {visible.map((a) => (
          <li key={a.id} className="border-b border-line">
            <MistakeCard attempt={a} showLesson={active === 'all'} toFix={toFix.has(a.id)} />
          </li>
        ))}
      </RowList>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <p id={statusId} aria-live="polite" className="text-body text-muted">
          {status}
        </p>
        {blankCount > 0 && blankCount < everything.length ? (
          <button
            type="button"
            aria-pressed={includeBlank}
            onClick={() => {
              setIncludeBlank((v) => !v)
              setShown(MISTAKES_PAGE_SIZE)
            }}
            className={buttonClass('ghost', 'md')}
          >
            {includeBlank ? 'Hide questions left blank' : `Also show ${plural(blankCount, 'question')} left blank`}
          </button>
        ) : null}
        {filtered.length > visible.length ? (
          <button type="button" onClick={() => setShown((n) => n + MISTAKES_PAGE_SIZE)} className={buttonClass('secondary', 'md')}>
            Show {Math.min(MISTAKES_PAGE_SIZE, filtered.length - visible.length)} more
          </button>
        ) : null}
      </div>
    </div>
  )
}
