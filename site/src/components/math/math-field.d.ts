import type { DetailedHTMLProps, HTMLAttributes } from 'react'
import type { MathfieldElement } from 'mathlive'

/**
 * JSX typing for MathLive's <math-field> custom element. Options are set
 * imperatively on the element (see MathInput); only standard attributes plus
 * MathLive's own kebab-case attributes are allowed here.
 */
type MathFieldAttributes = DetailedHTMLProps<HTMLAttributes<MathfieldElement>, MathfieldElement> & {
  placeholder?: string
  'math-virtual-keyboard-policy'?: 'auto' | 'manual' | 'sandboxed'
  'smart-mode'?: 'on' | 'off'
  'smart-fence'?: 'on' | 'off'
  'read-only'?: boolean
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'math-field': MathFieldAttributes
    }
  }
}
