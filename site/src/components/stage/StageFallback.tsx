import { lessonIndicesForSet } from './stageMath'
import type { StageConfig, StageLesson } from './types'

/**
 * Without WebGL: a still collage of the covers, each lesson once, in course order, dimmed like the
 * ring (greyscale for the mono set; a unit's own covers brought out on its page). Decoration only,
 * like the canvas.
 */
export function StageFallback({ lessons, config }: { lessons: readonly StageLesson[]; config: StageConfig | null }) {
  if (lessons.length === 0) return null
  const set = config?.set ?? 'all'
  const mine = new Set(lessonIndicesForSet(lessons, set))
  const dim = Math.min(0.9, Math.max(0, config?.dim ?? 0.5))
  return (
    <div className="tg-stage-collage" data-mono={set === 'mono' ? '' : undefined} style={{ filter: `brightness(${1 - dim})${set === 'mono' ? ' grayscale(1)' : ' saturate(0.8)'}` }}>
      {lessons.map((lesson, i) => (
        <img
          key={lesson.id}
          src={lesson.cover}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          data-recede={mine.has(i) ? undefined : ''}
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
