import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonClasses'
import { cx } from './cx'
import { Spinner } from './Icon'

export type { ButtonSize, ButtonVariant } from './buttonClasses'

interface CommonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** icon or element before the label */
  leading?: ReactNode
  /** icon or element after the label */
  trailing?: ReactNode
  /** stretch to the container width */
  block?: boolean
  /** a long label that may wrap onto a second line (never runs out of the button) */
  wrap?: boolean
  className?: string
  children?: ReactNode
}

type NativeButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & {
    to?: undefined
    href?: undefined
    /** shows a spinner, disables the button and sets aria-busy */
    loading?: boolean
    ref?: Ref<HTMLButtonElement>
  }

type RouterLinkProps = CommonProps &
  Omit<LinkProps, 'className' | 'children'> & {
    loading?: undefined
    ref?: Ref<HTMLAnchorElement>
  }

type AnchorProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children'> & {
    href: string
    to?: undefined
    loading?: undefined
    ref?: Ref<HTMLAnchorElement>
  }

export type ButtonProps = NativeButtonProps | RouterLinkProps | AnchorProps

/**
 * Button with variants and sizes. Renders a router <Link> when `to` is given,
 * a plain <a> when `href` is given, otherwise a <button type="button">.
 */
export function Button(props: ButtonProps) {
  const { variant, size, leading, trailing, block, wrap, className, children } = props
  const classes = buttonClasses({ variant, size, block, wrap, className })

  if (props.to !== undefined) {
    const { variant: _v, size: _s, leading: _l, trailing: _t, block: _b, wrap: _w, className: _c, children: _ch, loading: _lo, ...linkProps } = props
    return (
      <Link {...linkProps} className={classes}>
        {leading}
        {children}
        {trailing}
      </Link>
    )
  }

  if (props.href !== undefined) {
    const { variant: _v, size: _s, leading: _l, trailing: _t, block: _b, wrap: _w, className: _c, children: _ch, loading: _lo, ...anchorProps } = props
    return (
      <a {...anchorProps} className={classes}>
        {leading}
        {children}
        {trailing}
      </a>
    )
  }

  const {
    variant: _v,
    size: _s,
    leading: _l,
    trailing: _t,
    block: _b,
    wrap: _w,
    className: _c,
    children: _ch,
    loading,
    disabled,
    type = 'button',
    ...buttonProps
  } = props
  return (
    <button {...buttonProps} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes}>
      {loading ? (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner size={18} />
        </span>
      ) : null}
      <span className={cx('inline-flex items-center justify-center gap-2', wrap && 'min-w-0', loading && 'invisible')}>
        {leading}
        {children}
        {trailing}
      </span>
    </button>
  )
}
