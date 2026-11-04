import type { IconProps } from '../ui/Icon'

/** "Not answered" mark — drawn to match the UI kit's 24 px, round-stroke icon set. */
export function MinusIcon({ size = 20, title, className, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      className={className ? `shrink-0 ${className}` : 'shrink-0'}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path d="M6 12h12" />
    </svg>
  )
}
