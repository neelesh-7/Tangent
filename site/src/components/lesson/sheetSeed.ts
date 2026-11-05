/**
 * Stable "set numbers" for the printables. A lesson's worksheet and its
 * solutions (and a unit's workbook and workbook solutions) must show the same
 * questions however they are opened, so the default seed comes from the id,
 * not from the clock. "New questions" on the sheet picks a random one and puts
 * it in the URL; the footer shows it so the exact sheet can be reprinted.
 */

/** FNV-1a, 32-bit. */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

/** A friendly 5-digit set number (10000–99999) for a lesson or unit id. */
export function defaultSetNumber(id: string): number {
  return 10000 + (hashString(`tangent:print:${id}`) % 90000)
}

/** `?seed=` → a non-negative safe integer, or null when missing or malformed. */
export function parseSeed(raw: string | null): number | null {
  if (!raw || !/^\d{1,10}$/.test(raw)) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) ? n : null
}
