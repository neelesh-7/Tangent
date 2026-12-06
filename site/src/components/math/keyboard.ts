import type { VirtualKeyboardKeycap, VirtualKeyboardLayout } from 'mathlive'

type Key = string | Partial<VirtualKeyboardKeycap>

const fn = (name: string): Partial<VirtualKeyboardKeycap> => ({
  latex: `\\${name}`,
  insert: `\\${name}\\left(#0\\right)`,
  class: 'small',
  tooltip: name,
})

/**
 * Compact on-screen keyboard for calculus answers: digits, the variables used
 * in the course, the four operations, powers, roots, brackets, constants and
 * the common functions. Fits a 320 px phone in four rows of ten keys (and a
 * half-width gap): keys are 44 px tall (math-input.css) but, ten across, about
 * 29 px wide there, as on a phone's own keyboard.
 *
 * Every variable a typed answer uses has a key of its own: x, y and h (First
 * Principles' f(x + h) and its quotients; mathInputSize.test.ts reads them from
 * the skills). Other letters, t among them, are a long press on x.
 */
const rows: Key[][] = [
  [
    { latex: 'x', variants: ['t', 'a', 'b', 'k', 'n', 'r', '\\theta'] },
    { latex: 'y' },
    { latex: 'h' },
    { latex: '\\pi', tooltip: 'pi' },
    { latex: 'e', tooltip: 'e (Euler’s number)' },
    '[separator-5]',
    '[7]',
    '[8]',
    '[9]',
    { latex: '\\frac{#@}{#?}', label: '&divide;', class: 'big-op hide-shift', tooltip: 'fraction' },
    '[backspace]',
  ],
  [
    fn('sin'),
    fn('cos'),
    fn('tan'),
    fn('ln'),
    { latex: '\\sqrt{#0}', tooltip: 'square root' },
    '[separator-5]',
    '[4]',
    '[5]',
    '[6]',
    { latex: '\\times', label: '&times;', class: 'big-op hide-shift', tooltip: 'multiply' },
    { latex: '#@^{#?}', tooltip: 'exponent' },
  ],
  [
    '[(]',
    '[)]',
    { latex: '#@^{2}', tooltip: 'squared' },
    { latex: ',', label: ',', insert: ',', tooltip: 'comma (separates answers)' },
    { latex: '\\left|#0\\right|', label: '|□|', tooltip: 'absolute value' },
    '[separator-5]',
    '[1]',
    '[2]',
    '[3]',
    { latex: '-', label: '&minus;', class: 'big-op hide-shift', tooltip: 'minus' },
    '[left]',
  ],
  [
    { latex: '=', label: '=', tooltip: 'equals' },
    { latex: '\\infty', tooltip: 'infinity' },
    { label: '[', key: '[', class: 'hide-shift', tooltip: 'open bracket' },
    { label: ']', key: ']', class: 'hide-shift', tooltip: 'close bracket' },
    // log with a base, as typing "log" on a computer keyboard gives (MathLive's own shortcut,
    // \log_{#?}): the caret starts in the base and the right arrow moves on to the argument, so
    // log, 7, right arrow, x gives \log_7x. A bracket after the base would take two right arrows (the
    // first stops between the base and the bracket). A long press gives base 10 or no base, with
    // brackets like the other functions.
    {
      latex: '\\log_{#?}',
      insert: '\\log_{#?}#?',
      class: 'small',
      tooltip: 'log with a base',
      variants: [
        { latex: '\\log_{10}', insert: '\\log_{10}\\left(#0\\right)', class: 'small', tooltip: 'log base 10' },
        { latex: '\\log', insert: '\\log\\left(#0\\right)', class: 'small', tooltip: 'log' },
      ],
    },
    '[separator-5]',
    '[0]',
    '[.]',
    { latex: '+', label: '+', class: 'big-op hide-shift', tooltip: 'plus' },
    '[right]',
    '[return]',
  ],
]

export const CALCULUS_KEYBOARD: VirtualKeyboardLayout = {
  id: 'tangent-calculus',
  label: 'Math',
  tooltip: 'Calculus keys',
  displayShiftedKeycaps: false,
  rows,
}
