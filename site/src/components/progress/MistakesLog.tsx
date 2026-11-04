import { useId, useMemo, useState } from 'react'
import { getLesson } from '../../content'
import { mistakes } from '../../lib/progress/selectors'
import type { Attempt, ProgressState } from '../../lib/progress/types'
import { plural } from './format'
import { MistakeCard } from './MistakeCard'
import { lessonTitle } from './names'
import { buttonClass, cardClass, cx, inputClass } from './styles'

export const MISTAKES_PAGE_SIZE = 10

/** Every part left blank (quiz ran out of time, or "Show me how" in practice). */
function isBlankAttempt(a: Attempt): boolean {
  return a.parts.length > 0 && a.parts.every((p) => p.generic === 'blank' || (!p.correct && p.response === null))
}

/** Every wrong answer, newest first, filterable by lesson, 10 at a time. */
export function MistakesLog({ state }: { state: ProgressState }) {
  const selectId = useId()
  const statusId = useId()
  const [lessonFilter, setLessonFilter] = useState('all')
  const [shown, setShown] = useState(MISTAKES_PAGE_SIZE)
  const [includeBlank, setIncludeBlank] = useState(false)

  const everything = useMemo(() => mistakes(state), [state])
  const blankCount = useMemo(() => everything.filter(isBlankAttempt).length, [everything])
  // Blank answers (timed-out quizzes, "Show me how") would bury the real mistakes, so they're opt-in.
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

  if (everything.length === 0) {
    return <p className={cx(cardClass, 'p-5 text-sm text-muted')}>No mistakes logged yet. When you get a question wrong, it lands here with the reason and the full solution.</p>
  }

  return (
    <div>
      {lessons.length > 1 ? (
        <div className="mb-4 max-w-sm">
          <label htmlFor={selectId} className="mb-1.5 block text-sm font-semibold text-ink">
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

      <ul className="space-y-3">
        {visible.map((a) => (
          <li key={a.id}>
            <MistakeCard attempt={a} showLesson={active === 'all'} />
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p id={statusId} aria-live="polite" className="text-sm text-muted">
          Showing {visible.length} of {plural(filtered.length, 'mistake')}
        </p>
        {blankCount > 0 && blankCount < everything.length ? (
          <button
            type="button"
            aria-pressed={includeBlank}
            onClick={() => {
              setIncludeBlank((v) => !v)
              setShown(MISTAKES_PAGE_SIZE)
            }}
            className={buttonClass('ghost', 'sm')}
          >
            {includeBlank ? 'Hide questions left blank' : `Also show ${plural(blankCount, 'question')} left blank`}
          </button>
        ) : null}
        {filtered.length > visible.length ? (
          <button type="button" onClick={() => setShown((n) => n + MISTAKES_PAGE_SIZE)} className={buttonClass('secondary', 'sm')}>
            Show {Math.min(MISTAKES_PAGE_SIZE, filtered.length - visible.length)} more
          </button>
        ) : null}
      </div>
    </div>
  )
}
