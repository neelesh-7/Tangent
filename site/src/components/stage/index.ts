/**
 * The 3D ring of lesson covers behind the page (docs/REDESIGN.md section 5).
 *
 * Mount <StageProvider> once around the app's routes (it owns the single fixed canvas). Then:
 * - useStagePage(config | null): the page's default setting (null: no ring on this page);
 * - useStageSection(ref, config): a section's setting, active once its top passes the bottom of the
 *   viewport (the last such section wins);
 * - useFocusLesson(): bring a lesson's card forward from outside, e.g. on a lesson link's focus;
 * - STAGE_PRESETS: starting settings to spread.
 *
 * Hover picks a card only where the ring shows through the page: not over text, links, controls or
 * panels with a background. Add `data-stage-ignore` to an element to keep the pointer from picking
 * cards through it.
 */
export { StageProvider } from './StageProvider'
export { useFocusLesson, useStagePage, useStageSection } from './hooks'
export { STAGE_PRESETS } from './presets'
export type { LessonRoom, Rect, StageConfig, StageSet } from './types'
