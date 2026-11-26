/**
 * Where a lesson's card comes forward from the Unit page's lesson rows: always beside the row's
 * text, never over it, and the biggest such space wins (stageMath's placeInRoom then sizes the card
 * and keeps it in the ring when the space is too small).
 */
import { describe, expect, it } from 'vitest'
import { placeInRoom } from '../stage/stageMath'
import { ROOM_INSET_Y, lessonRowRoomRect, type Box } from './lessonRowRoom'

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom })
const overlaps = (a: { left: number; top: number; width: number; height: number }, b: Box) =>
  a.left < b.right && a.left + a.width > b.left && a.top < b.bottom && a.top + a.height > b.top

// 1440 px wide: the title column starts at 397, the disclosure button sits at 1254 to 1298
const row = box(141, 300, 1298, 475)
const title = box(397, 348, 700, 392)
const facts = box(397, 400, 520, 428)

describe('the room beside a lesson row', () => {
  it('is right of a closed row’s title and facts, left of its button, inside its dividers', () => {
    const room = lessonRowRoomRect({ row, header: [title, facts], headerRight: 1254, panel: null })
    expect(room).toEqual({ left: 700, top: 300 + ROOM_INSET_Y, width: 554, height: 175 - 2 * ROOM_INSET_Y })
    for (const text of [title, facts]) expect(overlaps(room!, text)).toBe(false)
  })

  it('takes the space beside the opened details when that holds the biggest card', () => {
    const open = box(141, 300, 1298, 900)
    const details = box(397, 480, 941, 860)
    const room = lessonRowRoomRect({ row: open, header: [title, facts], headerRight: 1254, panel: { top: 470, texts: [details] } })
    // beside the details, where the button column is empty too
    expect(room).toEqual({ left: 941, top: 470, width: 1298 - 941, height: 900 - ROOM_INSET_Y - 470 })
    for (const text of [title, facts, details]) expect(overlaps(room!, text)).toBe(false)
  })

  it('never starts left of a long title that reaches past the details', () => {
    const open = box(141, 300, 1298, 900)
    const longTitle = box(397, 348, 1200, 392)
    const details = box(397, 480, 941, 860)
    const room = lessonRowRoomRect({ row: open, header: [longTitle, facts], headerRight: 1254, panel: { top: 470, texts: [details] } })
    expect(room).not.toBeNull()
    for (const text of [longTitle, facts, details]) expect(overlaps(room!, text)).toBe(false)
  })

  it('leaves no room when the text fills the row (a phone), so the card stays in the ring', () => {
    const phone = box(16, 300, 359, 420)
    const wide = box(98, 320, 315, 380)
    expect(lessonRowRoomRect({ row: phone, header: [wide], headerRight: 315, panel: null })).toBeNull()
    // a sliver of space is too small for a card
    const sliver = lessonRowRoomRect({ row: phone, header: [box(98, 320, 200, 380)], headerRight: 315, panel: null })
    expect(sliver).not.toBeNull()
    expect(placeInRoom(sliver!, null, { width: 375, height: 812 })).toBeNull()
  })

  it('gives a closed row at 1440 px a card that fits between its dividers', () => {
    const room = lessonRowRoomRect({ row, header: [title, facts], headerRight: 1254, panel: null })
    const anchor = { left: title.left, top: title.top, width: title.right - title.left, height: title.bottom - title.top }
    const card = placeInRoom(room!, anchor, { width: 1440, height: 900 })
    expect(card).not.toBeNull()
    expect(card!.top).toBeGreaterThanOrEqual(row.top + ROOM_INSET_Y - 0.01)
    expect(card!.top + card!.height).toBeLessThanOrEqual(row.bottom - ROOM_INSET_Y + 0.01)
    for (const text of [title, facts]) expect(overlaps(card!, text)).toBe(false)
  })
})
