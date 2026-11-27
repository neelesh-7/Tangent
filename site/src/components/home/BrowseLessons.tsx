import { useId, useRef } from 'react'
import { BROWSE_SECTION, STAGE_PRESETS, useStageSection } from '../stage'
import './units.css'

/**
 * The home page's browse section, right after the units: an empty space about a screen and a
 * quarter tall where the 3D ring is the subject (STAGE_PRESETS.browse): every lesson's cover once,
 * on a deep ring in perspective, each turned part way to the viewer, in unit groups named beside
 * them. Hovering a cover (or tapping it) opens it in place: it comes towards the viewer, about twice
 * its size, its neighbours easing apart, with its caption and teaser, and the caption links to the
 * lesson; covers open nowhere else, so they never open over text. No text on screen: a visually hidden heading and note, since every
 * lesson is also a link in the units list above (the ring itself is decoration, aria-hidden).
 *
 * Its setting starts to blend in once its top is 60% down the screen (BROWSE_SECTION), not at the
 * bottom: by then the last lesson row of the units list above has passed the reading line, so
 * every row, the last one included, opens its card in the array before the ring leaves it.
 */
export function BrowseLessons() {
  const ref = useRef<HTMLElement>(null)
  const titleId = useId()
  useStageSection(ref, STAGE_PRESETS.browse, BROWSE_SECTION)
  return (
    <section ref={ref} aria-labelledby={titleId} className="tg-home-browse tg-home-pad">
      <h2 id={titleId} className="sr-only">
        Browse every lesson
      </h2>
      <p className="sr-only">Every lesson is also listed in the units section above.</p>
    </section>
  )
}
