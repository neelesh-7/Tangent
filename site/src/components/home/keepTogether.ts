/**
 * A time for a narrow label column, kept from breaking inside a number and its unit. Shared by the
 * home page's Tests and exam rows (testRows.ts), the unit page's test row and the test start
 * screens (assessment/copy.ts). A file of its own with no imports: copy.ts loads on every page
 * (the header's Up next reads it), and importing testRows.ts there would load the test rows, the
 * saved-test storage and, through it, the answer checker on every page too.
 */

/** "1 h 30 min" with no-break spaces inside each number and unit, so a narrow column breaks as "1 h" / "30 min". */
export function keepTogether(text: string): string {
  return text.replace(/(\d) (h|min)\b/g, '$1 $2')
}
