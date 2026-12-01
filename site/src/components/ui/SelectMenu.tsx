import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'
import { CheckIcon } from './Icon'
import { clippingAncestor, menuRoom, visibleBand, type MenuPlacement } from './menuRoom'

export interface SelectMenuOption<T extends string | number> {
  value: T
  label: ReactNode
  icon?: ReactNode
}

export interface SelectMenuProps<T extends string | number> {
  /** accessible name of the trigger, e.g. "Theme: System" */
  triggerLabel: string
  /** visible trigger content (icon and/or text) */
  trigger: ReactNode
  triggerClassName?: string
  /** heading shown at the top of the menu */
  menuLabel?: string
  options: SelectMenuOption<T>[]
  value: T
  onChange: (value: T) => void
  /** told when the menu opens and when it closes (the video player keeps its controls up meanwhile) */
  onOpenChange?: (open: boolean) => void
  placement?: MenuPlacement
  /** visual style of the popover; "dark" for on-video menus */
  surface?: 'default' | 'dark'
  className?: string
}

/**
 * Menu button with a single-choice list (role="menu" + menuitemradio).
 * Keyboard: Enter/Space/↓ open on the current choice, ↑/↓/Home/End move,
 * Enter/Space choose, Esc closes and returns focus, Tab closes.
 */
export function SelectMenu<T extends string | number>({
  triggerLabel,
  trigger,
  triggerClassName,
  menuLabel,
  options,
  value,
  onChange,
  onOpenChange,
  placement = 'bottom-end',
  surface = 'default',
  className,
}: SelectMenuProps<T>) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const onOpenChangeRef = useRef(onOpenChange)
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  })

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )

  // The menu keeps inside the box that clips it and the window, and scrolls inside when its rows need
  // more room (the speed menu's 44 px rows rise past the top of a small player). Set on the element
  // before paint and before the effect below moves focus in, so focusing a row scrolls the menu, never
  // the overflow-hidden player behind it.
  useLayoutEffect(() => {
    const root = rootRef.current
    const menu = menuRef.current
    if (!open || !root || !menu) return
    const clip = clippingAncestor(root)
    const fit = () => {
      const bounds = visibleBand(clip ? clip.getBoundingClientRect() : null, window.innerHeight)
      // its whole height uncapped: the scrolled content plus the borders (read without lifting the
      // cap, which would lose the scroll position)
      const natural = menu.scrollHeight + menu.offsetHeight - menu.clientHeight
      const room = menuRoom(placement, root.getBoundingClientRect(), bounds, natural)
      menu.style.maxHeight = room === null ? '' : `${room}px`
    }
    fit()
    // the player going fullscreen or the window changing size while the menu is open
    const observer = new ResizeObserver(fit)
    observer.observe(clip ?? document.documentElement)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [open, placement])

  // once when it opens, once when it closes (or goes away open)
  useEffect(() => {
    if (!open) return
    const report = onOpenChangeRef.current
    report?.(true)
    return () => report?.(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    itemRefs.current[selectedIndex]?.focus()
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, selectedIndex])

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(true)
    }
  }

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null)
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (e.key === 'ArrowDown') next = (current + 1) % items.length
    else if (e.key === 'ArrowUp') next = (current - 1 + items.length) % items.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = items.length - 1
    else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close(true)
      return
    } else if (e.key === 'Tab') {
      setOpen(false)
      return
    }
    if (next >= 0) {
      e.preventDefault()
      e.stopPropagation()
      items[next]?.focus()
    }
    // keep other keyboard shortcuts (e.g. the video player's) from firing while the menu is open
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation()
  }

  const dark = surface === 'dark'

  return (
    <div ref={rootRef} className={cx('relative inline-flex', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKey}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open ? (
        <div
          ref={menuRef}
          id={`${id}-menu`}
          role="menu"
          aria-label={menuLabel ?? triggerLabel}
          onKeyDown={onMenuKey}
          className={cx(
            // max height: set when it opens (above); past it the rows scroll, the page stays put
            'absolute z-50 min-w-44 animate-pop-in overflow-y-auto overscroll-contain border p-1.5',
            // the video player's menus keep their dark chrome (and a dark scroll bar when they scroll);
            // elsewhere a flat panel whose edge is the form-field border (3:1), so it stands off the
            // panel it opens over without a shadow
            dark ? 'rounded-xl border-white/10 bg-black/85 text-white shadow-pop backdrop-blur-md scheme-dark' : 'rounded-card border-field bg-surface text-ink',
            placement.startsWith('bottom') ? 'top-full mt-2' : 'bottom-full mb-2',
            placement.endsWith('end') ? 'right-0' : 'left-0',
          )}
        >
          {menuLabel ? (
            <div
              className={cx(
                'px-2.5 pb-1.5 pt-1',
                dark ? 'text-[0.7rem] font-bold uppercase tracking-[0.08em] text-white/70' : 'text-sm font-medium text-muted',
              )}
            >
              {menuLabel}
            </div>
          ) : null}
          {options.map((opt, i) => {
            const checked = opt.value === value
            return (
              <button
                key={String(opt.value)}
                ref={(el) => {
                  itemRefs.current[i] = el
                }}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                tabIndex={-1}
                onClick={() => {
                  onChange(opt.value)
                  close(true)
                }}
                className={cx(
                  // 44 px rows with a mouse too (the items touch, so the row itself is the target)
                  'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium outline-none transition-colors',
                  // keyboard focus: a tint plus an inset ring. Light: the white ring (the tint alone is 1.2:1
                  // on the panel in grey). Dark (the player's menus): a 2 px white ring, 9:1 or more on the
                  // tint and on the black panel over any frame (the tint alone was 1.6:1); hover keeps its tint
                  dark
                    ? 'hover:bg-white/10 focus-visible:bg-white/15 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white'
                    : 'hover:bg-surface-2 focus-visible:bg-brand-50 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-brand-500',
                  checked && (dark ? 'text-white' : 'text-brand-ink'),
                )}
              >
                {opt.icon ? <span className="shrink-0 opacity-80">{opt.icon}</span> : null}
                <span className="flex-1">{opt.label}</span>
                <CheckIcon size={16} className={checked ? 'opacity-100' : 'opacity-0'} />
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
