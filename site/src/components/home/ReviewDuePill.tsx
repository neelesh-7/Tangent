import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { dueSkills } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { plural } from '../progress/format'
import { ArrowRightIcon, RefreshIcon } from '../progress/icons'
import { dueReviewHref } from '../progress/names'
import { dueQuestionCount } from '../progress/reviewCount'
import { useMinuteClock } from '../progress/useMinuteClock'
import { BUTTON_FEEL, BUTTON_VARIANTS } from '../ui/buttonClasses'
import { cx } from '../ui/cx'

/** The pill's look: the redesign's white pill with the page grey on it (the primary button's fill, hover and focus ring). */
const REVIEW_PILL_CLASS = cx(
  'inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 py-1.5 text-sm',
  BUTTON_VARIANTS.primary,
  BUTTON_FEEL,
)

/**
 * The home page's spaced-review reminder, shown only while a review is due: "Review due: N
 * questions", linking to the due review. A white pill like the site's other pills and tags (owner
 * checklist A1, docs/REDESIGN.md section 3: no grey-filled pills), its icons in the pill's own
 * grey. The same count My progress and /review?focus=due show (progress/reviewCount.ts).
 */
export function ReviewDuePill({ state }: { state: ProgressState }) {
  const now = useMinuteClock()
  const questions = useMemo(() => dueQuestionCount(dueSkills(state, now)), [state, now])
  if (questions === 0) return null
  return (
    <Link to={dueReviewHref()} className={REVIEW_PILL_CLASS}>
      <RefreshIcon size={16} />
      <span className="min-w-0 truncate">{`Review due: ${plural(questions, 'question')}`}</span>
      <ArrowRightIcon size={16} />
    </Link>
  )
}
