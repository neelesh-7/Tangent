// Weekly streak copy and the "should it be shown at all" hook (kept out of the component file for fast refresh).
import { useMemo } from 'react'
import { useStreakHidden } from '../../lib/progress/preferences'
import { weeklyStreak, type WeeklyStreak } from '../../lib/progress/selectors'
import type { ProgressState } from '../../lib/progress/types'
import { plural } from './format'
import { useMinuteClock } from './useMinuteClock'

/** The rule, exactly as selectors.ts weeklyStreak counts a week. */
export const STREAK_RULE = 'A week (Monday to Sunday) counts toward your streak when you finish at least one practice set, review set, unit test or the exam in it.'

const endFmt = new Intl.DateTimeFormat('en-CA', { weekday: 'long', hour: 'numeric', minute: '2-digit' })

/** "This week: done" or "This week: not yet · ends Sunday 11:59 p.m." */
export function thisWeekLine(st: WeeklyStreak): string {
  return st.thisWeekDone ? 'This week: done' : `This week: not yet · ends ${endFmt.format(st.weekEndsAt)}`
}

export function bestLine(st: WeeklyStreak): string {
  return `Best: ${plural(st.best, 'week')}`
}

/** The streak, or null when it should not be shown (never earned yet, or turned off in Settings). */
export function useVisibleStreak(state: ProgressState): WeeklyStreak | null {
  const now = useMinuteClock()
  const hidden = useStreakHidden()
  const st = useMemo(() => weeklyStreak(state, now), [state, now])
  return hidden || st.best < 1 ? null : st
}
