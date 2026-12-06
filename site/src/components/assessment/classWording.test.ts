/**
 * The student's own class, never "the class": a student can't place "the class's test" or "the
 * class's own unit order" (the course follows one class's materials, an internal fact). The start
 * screens' calculator line and the Units note speak of "your class", like the course summary ("in the
 * order your class teaches it") and the Units heading ("in the order your school teaches it"), with the
 * curly apostrophe the rest of the copy uses.
 */
import { describe, expect, it } from 'vitest'
import { calculatorRule, examConventions } from './copy'
import unitsOverviewSrc from '../course/UnitsOverview.tsx?raw'

/** The code without its comments (the comments may name the class the course follows). */
const code = (src: string) => src.replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('“your class”, never “the class”', () => {
  it('words the calculator line as the student’s own class’s test', () => {
    expect(calculatorRule([1], 'test')).toBe('No calculator, as on your class’s test for this unit.')
    expect(calculatorRule([1, 2, 3], 'exam')).toBe('No calculator, as on your class’s tests for these units.')
    expect(calculatorRule([4, 5], 'exam')).toBe('Calculator allowed, as on your class’s tests.')
    expect(calculatorRule([1, 4], 'exam')).toBe('Calculator allowed only on the Unit 4 part; none on the others.')
    expect(calculatorRule([6], 'test')).toBeNull()
    expect(examConventions([1, 2, 3])[0]).toBe('No calculator, as on your class’s tests for these units.')
  })

  it('never says “the class” in any calculator line, and uses curly apostrophes', () => {
    const units = [[1], [2], [3], [4], [5], [5.5], [1, 2], [1, 2, 3], [4, 5], [1, 4], [3, 5, 5.5]]
    const lines = units.flatMap((u) => [calculatorRule(u, 'test'), calculatorRule(u, 'exam')]).filter((l): l is string => l !== null)
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(line).not.toMatch(/\bthe class/i)
      expect(line).not.toContain("'")
    }
  })

  it('says the lessons follow “your class’s unit order” on the Units section', () => {
    const text = code(unitsOverviewSrc).replace(/\s+/g, ' ')
    expect(text).toContain('follow your class’s unit order, so what you watch tonight matches what you saw in class today.')
    expect(text).not.toMatch(/\bthe class[’']s\b/i)
  })
})
