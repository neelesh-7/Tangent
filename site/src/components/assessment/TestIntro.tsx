import { formatDuration } from '../course/assessmentInfo'
import { pluralise } from '../problem/format'
import { Button } from '../ui/Button'
import { AlertIcon, InfoIcon, StopwatchIcon } from '../ui/Icon'

export interface TestIntroProps {
  /** "Unit 1 test", "Practice exam" (the page's h1) */
  title: string
  questions: number
  /** time limit */
  minutes: number
  /** extra facts for the facts line, e.g. "One sitting", "No calculator" */
  facts?: (string | null | undefined)[]
  /** best finished attempt so far, as a whole percentage */
  best?: number | null
  /** e.g. "This test was handed in in another tab." */
  notice?: string | null
  error?: string | null
  startLabel: string
  onStart: () => void
}

/** The page before a timed unit test or the practice exam: the facts and ONE Start button. */
export function TestIntro({ title, questions, minutes, facts = [], best, notice, error, startLabel, onStart }: TestIntroProps) {
  const line = [pluralise(questions, 'question'), formatDuration(minutes), ...facts].filter(Boolean).join(' · ')
  return (
    <div className="animate-rise motion-reduce:animate-none">
      {notice ? (
        <p role="status" className="mb-5 flex items-center gap-3 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-[0.98rem] text-ink">
          <InfoIcon size={20} className="shrink-0 text-brand-ink" />
          {notice}
        </p>
      ) : null}
      <h1 className="text-3xl font-extrabold leading-[1.1] text-ink sm:text-4xl">{title}</h1>
      <p className="mt-3 text-lg text-ink">{line}</p>
      {best !== null && best !== undefined ? <p className="mt-1 text-[0.98rem] text-muted">Best: {best}%</p> : null}
      {error ? (
        <p role="alert" className="mt-6 flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <AlertIcon size={18} />
          {error}
        </p>
      ) : null}
      <Button size="lg" onClick={onStart} leading={<StopwatchIcon size={18} />} className="mt-7 w-full sm:w-auto">
        {startLabel}
      </Button>
    </div>
  )
}
