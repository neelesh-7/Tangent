// STUB — owned by builder C. Segmented bar + % for a unit/course MasterySummary.
import type { MasterySummary } from "../../lib/progress/selectors"

export function MasteryBar({ summary }: { summary: MasterySummary; label?: string }) {
  return <span>{summary.pct}%</span>
}
