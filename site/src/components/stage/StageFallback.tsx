import { lessonIndicesForSet } from './stageMath'
import type { StageConfig, StageLesson } from './types'

const TILES = 64

/**
 * Without WebGL: a still collage of the covers, dimmed like the ring (greyscale for the mono set).
 * Decoration only, like the canvas.
 */
export function StageFallback({ lessons, config }: { lessons: readonly StageLesson[]; config: StageConfig | null }) {
  if (lessons.length === 0) return null
  const set = config?.set ?? 'all'
  const indices = lessonIndicesForSet(lessons, set)
  const tiles = Array.from({ length: TILES }, (_, i) => lessons[indices[i % indices.length]])
  const dim = Math.min(0.9, Math.max(0, config?.dim ?? 0.5))
  return (
    <div className="tg-stage-collage" data-mono={set === 'mono' ? '' : undefined} style={{ filter: `brightness(${1 - dim})${set === 'mono' ? ' grayscale(1)' : ' saturate(0.8)'}` }}>
      {tiles.map((lesson, i) => (
        <img
          key={`${i}-${lesson.id}`}
          src={lesson.cover}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={(e) => {
            const img = e.currentTarget
            if (img.dataset.fallback !== 'poster' && lesson.poster !== lesson.cover) {
              img.dataset.fallback = 'poster'
              img.src = lesson.poster
            }
          }}
        />
      ))}
    </div>
  )
}
