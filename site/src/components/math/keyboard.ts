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
 */
const rows: Key[][] = [
  [
    { latex: 'x', variants: ['a', 'b', 'k', 'n', 'r', '\\theta'] },
    { latex: 'y' },
    { latex: 't' },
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
    { latex: '\\log', class: 'small', insert: '\\log\\left(#0\\right)', tooltip: 'log' },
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
