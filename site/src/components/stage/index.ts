/**
 * The 3D ring of lesson covers behind the page (docs/REDESIGN.md section 5): one card per published
 * lesson, in unit groups.
 *
 * Mount <StageProvider> once around the app's routes (it owns the single fixed canvas). Then:
 * - useStagePage(config | null): the page's default setting (null: no ring on this page);
 * - useStageSection(ref, config): a section's setting, blended in as the section scrolls in;
 * - useFocusLesson(): open a lesson's card in place from outside, e.g. from a lesson row;
 * - useStageSectionHolds(ref): whether that section's setting holds the ring by itself (no
 *   transition under way), when a lesson list may open its active row's card;
 * - usePointedLesson(): the lesson whose card the mouse is over in the units array;
 * - useOpenCardBox(): where the units array's open card is on screen (hover intent, hoverIntent.ts);
 * - STAGE_PRESETS: starting settings to spread.
 *
 * Cards open on hover or tap in a section whose setting has `browse` (the home page's browse
 * section), and on hover in the units array beside the text (a mouse, from 768 px), never where text
 * is on screen; and there only where the ring shows through the page:
 * not over text, links, controls or panels with a background. Add `data-stage-ignore` to an element
 * to keep the pointer from picking cards through it. An open card, in the units array and in the
 * browse section, carries a play overlay on the card itself, the lesson's title on it
 * (cardOverlay.ts; a click on the card opens its lesson); the browse section's caption beside it is
 * the keyboard's link.
 */
export { StageProvider } from './StageProvider'
export { useFocusLesson, useOpenCardBox, usePointedLesson, useStagePage, useStageSection, useStageSectionHolds } from './hooks'
export { AFTER_BROWSE, BROWSE_SECTION, STAGE_PRESETS, UNITS_SECTION } from './presets'
export type { Rect, StageConfig, StageLayout, StageSet } from './types'
