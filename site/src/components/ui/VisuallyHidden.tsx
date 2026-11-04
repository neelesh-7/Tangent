import type { ElementType, HTMLAttributes, ReactNode } from 'react'

/** Content for screen readers only (Tailwind's sr-only). */
export function VisuallyHidden({ as: Tag = 'span', children, ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType; children?: ReactNode }) {
  return (
    <Tag className="sr-only" {...rest}>
      {children}
    </Tag>
  )
}
