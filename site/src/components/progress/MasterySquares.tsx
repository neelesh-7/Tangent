// STUB — owned by builder C. One small square per skill, coloured by mastery level (Khan-style).
import type { MasteryLevel } from "../../lib/progress/types"

export function MasterySquares({ levels }: { levels: MasteryLevel[]; size?: "sm" | "md" }) {
  return <span>{levels.length}</span>
}
