import { describe, expect, it } from 'vitest'
import { defaultSetNumber, hashString, parseSeed } from '../lesson/sheetSeed'
import { notesPrintHref, parseUnitPrintKind, unitPrintHref, worksheetHref } from './printPaths'

describe('set numbers', () => {
  it('are stable 5-digit numbers per id', () => {
    const a = defaultSetNumber('mcv4u.u2.power-rule')
    expect(a).toBe(defaultSetNumber('mcv4u.u2.power-rule'))
    expect(a).toBeGreaterThanOrEqual(10000)
    expect(a).toBeLessThanOrEqual(99999)
    expect(defaultSetNumber('mcv4u.u1')).not.toBe(defaultSetNumber('mcv4u.u2'))
    expect(hashString('')).toBe(0x811c9dc5)
  })

  it('parse from the URL', () => {
    expect(parseSeed('48213')).toBe(48213)
    expect(parseSeed('0')).toBe(0)
    expect(parseSeed(null)).toBeNull()
    expect(parseSeed('-3')).toBeNull()
    expect(parseSeed('12.5')).toBeNull()
    expect(parseSeed('12345678901')).toBeNull()
  })
})

describe('print links', () => {
  it('worksheet and its solutions share the lesson’s set', () => {
    const set = defaultSetNumber('mcv4u.u2.power-rule')
    expect(worksheetHref('mcv4u.u2.power-rule')).toBe(`/worksheet/mcv4u.u2.power-rule?seed=${set}`)
    expect(worksheetHref('mcv4u.u2.power-rule', { solutions: true })).toBe(`/worksheet/mcv4u.u2.power-rule?seed=${set}&v=solutions`)
    expect(worksheetHref('mcv4u.u2.power-rule', { seed: 7, solutions: true })).toBe('/worksheet/mcv4u.u2.power-rule?seed=7&v=solutions')
  })

  it('notes and unit packages', () => {
    expect(notesPrintHref('mcv4u.u1.first-principles', 'blank')).toBe('/print/notes/mcv4u.u1.first-principles?v=blank')
    expect(unitPrintHref('mcv4u.u1', 'workbook')).toBe('/print/unit/mcv4u.u1?kind=workbook')
    expect(unitPrintHref('mcv4u.u1', 'workbook-solutions', 123)).toBe('/print/unit/mcv4u.u1?kind=workbook-solutions&seed=123')
    expect(parseUnitPrintKind('notes-filled')).toBe('notes-filled')
    expect(parseUnitPrintKind('nonsense')).toBe('notes')
    expect(parseUnitPrintKind(null)).toBe('notes')
  })
})
