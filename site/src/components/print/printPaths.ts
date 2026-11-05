/**
 * Links to the printables. Kept next to the print pages so the lesson page,
 * the worksheet toolbar and the unit packages build the same URLs.
 */
import { paths } from '../course/courseHelpers'
import { defaultSetNumber } from '../lesson/sheetSeed'

export type NotesPrintVariant = 'blank' | 'filled'
export type UnitPrintKind = 'notes' | 'notes-filled' | 'workbook' | 'workbook-solutions'

export const UNIT_PRINT_KINDS: readonly UnitPrintKind[] = ['notes', 'notes-filled', 'workbook', 'workbook-solutions']

/** `/worksheet/:id?seed=…` (questions) or `…&v=solutions`. The seed defaults to the lesson's fixed set number. */
export function worksheetHref(lessonId: string, opts: { seed?: number; solutions?: boolean } = {}): string {
  const q = new URLSearchParams()
  q.set('seed', String(opts.seed ?? defaultSetNumber(lessonId)))
  if (opts.solutions) q.set('v', 'solutions')
  return `${paths.worksheet(lessonId)}?${q.toString()}`
}

export function notesPrintHref(lessonId: string, v: NotesPrintVariant): string {
  return paths.notesPrint(lessonId, v)
}

/** `/print/unit/:id?kind=…` (+ `&seed=` for a workbook set other than the unit's default). */
export function unitPrintHref(unitId: string, kind: UnitPrintKind, seed?: number): string {
  const base = paths.unitPrint(unitId, kind)
  return seed === undefined ? base : `${base}&seed=${seed}`
}

export function parseUnitPrintKind(raw: string | null): UnitPrintKind {
  return UNIT_PRINT_KINDS.includes(raw as UnitPrintKind) ? (raw as UnitPrintKind) : 'notes'
}
