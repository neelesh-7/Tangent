/**
 * Where a lesson's card may come forward on the 3D ring from the Unit page's lesson rows
 * (UnitLessonRow): the empty space a row leaves to the right of its text, so the card covers none
 * of it. The ring places the card inside this space and keeps it in the ring when the space is too
 * small for one (stageMath placeInRoom); on narrow screens the text fills the row and it always is.
 */
import type { RoomRect } from '../home/ringLesson'

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface LessonRowBoxes {
  /** the whole row, its opened details included */
  row: Box
  /** the row's own text: its title and its facts */
  header: readonly Box[]
  /** where the space beside the title stops on the right: the left of the row's disclosure button */
  headerRight: number
  /** the opened details (null while the row is closed): their top and their text column */
  panel: { top: number; texts: readonly Box[] } | null
}

/** Space kept between the card and the row's dividers above and below it. */
export const ROOM_INSET_Y = 12

/** How wide a 16:9 card can be inside `r`. */
function cardWidth(r: RoomRect): number {
  return Math.min(r.width, (r.height * 16) / 9)
}

/**
 * The biggest empty space in a lesson row, measured by the widest 16:9 card it holds: beside the
 * title and facts (above the details), beside the details (where the arrow column is empty too), or
 * beside both over the whole row. The card keeps ROOM_INSET_Y clear of the row's dividers. Null
 * when the text leaves no space at all.
 */
export function lessonRowRoomRect({ row, header, headerRight, panel }: LessonRowBoxes): RoomRect | null {
  const rightOf = (boxes: readonly Box[]) => (boxes.length > 0 ? Math.max(...boxes.map((b) => b.right)) : row.left)
  const top = row.top + ROOM_INSET_Y
  const bottom = row.bottom - ROOM_INSET_Y
  const candidates: RoomRect[] = []
  const add = (left: number, t: number, right: number, b: number) => {
    if (right > left && b > t) candidates.push({ left, top: t, width: right - left, height: b - t })
  }
  const headerLeft = rightOf(header)
  add(headerLeft, top, headerRight, panel ? panel.top : bottom)
  if (panel) {
    const panelLeft = rightOf(panel.texts)
    add(panelLeft, panel.top, row.right, bottom)
    add(Math.max(headerLeft, panelLeft), top, headerRight, bottom)
  }
  let best: RoomRect | null = null
  for (const c of candidates) if (!best || cardWidth(c) > cardWidth(best)) best = c
  return best
}

/**
 * The room in the lesson row that `link` (its title link) sits in, measured now: the row carries
 * `data-lesson-row`, its title and facts `data-room-text="header"`, its opened details
 * `data-lesson-details` with their text column marked `data-room-text="panel"`. For useFocusLesson's
 * `room`: the ring measures it each time it places the card.
 */
export function lessonRowRoom(link: Element): RoomRect | null {
  const row = link.closest('[data-lesson-row]')
  if (!row) return null
  const shown = (els: Iterable<Element>) =>
    [...els].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
  const rowBox = row.getBoundingClientRect()
  const button = row.querySelector('button[aria-controls]')
  const buttonBox = button?.getBoundingClientRect()
  const details = row.querySelector('[data-lesson-details]')
  const detailsBox = details?.getBoundingClientRect()
  return lessonRowRoomRect({
    row: rowBox,
    header: shown(row.querySelectorAll('[data-room-text="header"]')),
    headerRight: buttonBox && buttonBox.width > 0 ? buttonBox.left : rowBox.right,
    panel:
      details && detailsBox && detailsBox.height > 0
        ? { top: detailsBox.top, texts: shown(details.querySelectorAll('[data-room-text="panel"]')) }
        : null,
  })
}
