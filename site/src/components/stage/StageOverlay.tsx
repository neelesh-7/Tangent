import { useState, type Ref } from 'react'
import { Link } from 'react-router-dom'
import type { CaptionState, StageGroup } from './types'

/**
 * The caption of the card open on the ring (the browse section): "Lesson N.M · M min", the title
 * and "Watch lesson", small, on its own dark backing, beside the card and never over it, the whole
 * caption the link to the lesson. The card itself carries the same on its face (the play overlay,
 * cardOverlay.ts), so the caption is the keyboard's way to the lesson: focusable while the card is
 * open, and shown only while it has keyboard focus (stage.css). The engine places it each frame (a
 * transform on this element) and says when its card is open. Only one card is open at a time.
 */
export function StageCaption({
  state,
  captionRef,
  onHold,
}: {
  state: CaptionState | null
  captionRef: Ref<HTMLAnchorElement>
  onHold: (kind: 'pointer' | 'focus', on: boolean) => void
}) {
  // keep the last lesson while the caption fades out
  const [last, setLast] = useState<CaptionState | null>(state)
  if (state && state !== last) setLast(state)
  const lesson = (state ?? last)?.lesson ?? null
  const shown = state?.shown === true
  return (
    <div className="tg-stage-overlays" data-print-hide>
      {lesson ? (
        <Link
          ref={captionRef}
          to={lesson.href}
          className="tg-stage-caption"
          data-stage-overlay=""
          data-shown={shown ? '' : undefined}
          inert={!shown}
          aria-hidden={shown ? undefined : true}
          tabIndex={shown ? 0 : -1}
          onPointerEnter={(e) => e.pointerType === 'mouse' && onHold('pointer', true)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && onHold('pointer', false)}
          onFocus={() => onHold('focus', true)}
          onBlur={() => onHold('focus', false)}
        >
          <span className="tg-stage-caption-meta">{lesson.meta}</span>
          <span className="tg-stage-caption-title">{lesson.title}</span>
          <span className="tg-stage-caption-cta">
            Watch lesson
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
          </span>
        </Link>
      ) : null}
    </div>
  )
}

/**
 * The unit labels ("Unit 1 · Derivatives"; "Unit 1" on a phone, stage.css), one per group of cards,
 * white on their own dark backing. They sit in the ring's layer, behind the page, and the engine
 * moves and fades each one with its group (only where the ring is the subject: the browse section
 * and the units array), keeping them off the page's text and off each other. Decoration: the layer
 * is aria-hidden, and every lesson is listed by unit in the units section.
 */
export function StageLabels({ groups, labelRefs }: { groups: readonly StageGroup[]; labelRefs: { current: (HTMLElement | null)[] } }) {
  return (
    <div className="tg-stage-labels">
      {groups.map((g, k) => (
        <span
          key={g.unitId}
          ref={(el) => {
            labelRefs.current[k] = el
          }}
          className="tg-stage-label"
        >
          {g.unit}
          <span className="tg-stage-label-name">{` · ${g.name}`}</span>
        </span>
      ))}
    </div>
  )
}
