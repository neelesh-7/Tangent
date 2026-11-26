/**
 * imdday's row grammar (docs/REDESIGN.md section 3, "Layout grammar"): a list of rows divided by
 * 1 px lines, each row a left column for a small label (unit number, minutes, dates), a wide
 * column for the title and its facts, and a narrow arrow column. A row can open into a panel under
 * it (the home page's units slide their lessons down; the Unit page's lessons open into details).
 *
 *   <RowList>
 *     <Row label="Unit 1" title="Derivatives" to={href} meta="5 lessons · 44 min" />
 *     <Row label="Unit 2" title="..." to={href} panel={<li>...</li>} panelAs="ol" panelLabel="Lessons in Unit 2" expandOnHover />
 *   </RowList>
 *
 * Opening a row: its disclosure button (aria-expanded, aria-controls) toggles the panel for touch
 * and keyboard; with `expandOnHover` a fine pointer resting on the row opens it, and with
 * `expandOnFocus` keyboard focus anywhere inside the row does; Escape closes it (focus goes back to
 * the button if it was inside the panel). The panel animates with useExpand (height, children
 * staggering in), or opens at once with motion reduced. Everything renders on the server: a closed
 * panel is in the markup with `hidden`.
 */
import { useEffect, useId, useReducer, useRef, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useExpand } from '../../lib/motion'
import { cx } from './cx'
import { CLOSED, HOVER_CLOSE_MS, HOVER_OPEN_MS, disclosure, isOpen } from './rowDisclosure'

function focusVisible(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  try {
    return target.matches(':focus-visible')
  } catch {
    return true // a browser without :focus-visible: treat all focus as keyboard focus
  }
}

interface DisclosureOptions {
  hover: boolean
  focus: boolean
  defaultOpen: boolean
}

function useRowDisclosure({ hover, focus, defaultOpen }: DisclosureOptions) {
  const [state, dispatch] = useReducer(disclosure, defaultOpen ? { ...CLOSED, pinned: true } : CLOSED)
  const open = isOpen(state)
  const timers = useRef<{ enter?: ReturnType<typeof setTimeout>; leave?: ReturnType<typeof setTimeout> }>({})
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)

  useEffect(
    () => () => {
      clearTimeout(timers.current.enter)
      clearTimeout(timers.current.leave)
    },
    [],
  )

  const rootProps = {
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      if (!hover || e.pointerType !== 'mouse') return
      clearTimeout(timers.current.leave)
      clearTimeout(timers.current.enter)
      timers.current.enter = setTimeout(() => dispatch('hover'), HOVER_OPEN_MS)
    },
    onPointerLeave: (e: PointerEvent<HTMLElement>) => {
      if (!hover || e.pointerType !== 'mouse') return
      clearTimeout(timers.current.enter)
      clearTimeout(timers.current.leave)
      timers.current.leave = setTimeout(() => dispatch('unhover'), HOVER_CLOSE_MS)
    },
    // React's focus and blur bubble (focusin, focusout)
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (focus && focusVisible(e.target)) dispatch('focus')
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
      dispatch('blur')
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Escape' || !open) return
      // focus inside the panel would be lost when it hides: hand it to the button first
      if (panelRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
      dispatch('escape')
    },
  }

  return { open, rootProps, buttonRef, panelRef, toggle: () => dispatch('toggle') }
}

// ---------------------------------------------------------------------------
// The arrow
// ---------------------------------------------------------------------------

/**
 * The thin arrow of the right-hand column, sized to the text around it (1em). Points right; turn it
 * with a rotate class (a disclosure turns it down when open).
 */
export function RowArrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cx('shrink-0 transition-transform duration-500 ease-expo', className)}
    >
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// RowList and Row
// ---------------------------------------------------------------------------

export interface RowListProps extends HTMLAttributes<HTMLElement> {
  /** 'ol' (default) for an ordered list such as units, 'ul' otherwise, 'div' when the rows are not a list */
  as?: 'ol' | 'ul' | 'div'
  ref?: Ref<HTMLElement>
}

/** The rows, with a 1 px line above the first (each row draws the line under itself). */
export function RowList({ as: Tag = 'ol', className, children, ref, ...rest }: RowListProps) {
  return (
    <Tag ref={ref as Ref<never>} className={cx('border-t border-line', className)} {...rest}>
      {children}
    </Tag>
  )
}

export interface RowProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** the left column: a short label such as "Unit 1", "1.3" or "35 min" (text-label) */
  label?: ReactNode
  /** the title (text-medium unless titleClassName says otherwise) */
  title: ReactNode
  /** the element around the title; default h3 */
  titleAs?: 'h2' | 'h3' | 'h4' | 'p' | 'div'
  /** size and colour of the title; default 'text-medium text-ink' */
  titleClassName?: string
  /** makes the title a link */
  to?: string
  /** more props for the title link (focus and hover handlers, state) */
  linkProps?: Omit<LinkProps, 'to' | 'className' | 'children'>
  /** the title link covers the whole row (not with a panel: the button must stay clickable) */
  stretch?: boolean
  /** facts about the row: counts, minutes, status, a best score */
  meta?: ReactNode
  /** colour (and size) of the facts; default 'text-muted'. Over the 3D ring take 'text-ink': the
   * dark theme's muted grey is not checked against the covers, white is (stageContrast.test.ts) */
  metaClassName?: string
  /** 'stack': meta under the title; 'split': beside it from 1024 px up (imdday's timetable) */
  layout?: 'stack' | 'split'
  /** the right column; default: an arrow for a linked row, the disclosure button for a row with a panel */
  aside?: ReactNode
  /** content that opens under the row; its direct children stagger in */
  panel?: ReactNode
  /** element of the panel: 'ol' or 'ul' when the panel's children are list items */
  panelAs?: 'div' | 'ol' | 'ul'
  /** accessible name of the disclosure button, e.g. "Lessons in Unit 1" */
  panelLabel?: string
  panelClassName?: string
  /** a fine pointer resting on the row opens the panel */
  expandOnHover?: boolean
  /** keyboard focus inside the row opens the panel */
  expandOnFocus?: boolean
  defaultOpen?: boolean
  /** element of the row; default li (inside a RowList that is a list) */
  as?: 'li' | 'div'
  ref?: Ref<HTMLElement>
}

/** One row of a RowList; see the top of this file. */
export function Row({
  label,
  title,
  titleAs: Title = 'h3',
  titleClassName = 'text-medium text-ink',
  to,
  linkProps,
  stretch = false,
  meta,
  metaClassName = 'text-muted',
  layout = 'stack',
  aside,
  panel,
  panelAs: Panel = 'div',
  panelLabel,
  panelClassName,
  expandOnHover = false,
  expandOnFocus = false,
  defaultOpen = false,
  as: Tag = 'li',
  className,
  ref,
  ...rest
}: RowProps) {
  const hasPanel = panel !== undefined && panel !== null && panel !== false
  const panelId = useId()
  const { open, rootProps, buttonRef, panelRef, toggle } = useRowDisclosure({ hover: expandOnHover, focus: expandOnFocus, defaultOpen })
  const visible = useExpand(panelRef, hasPanel && open)
  const stretched = stretch && !hasPanel && to !== undefined

  const right =
    aside !== undefined ? (
      aside
    ) : hasPanel ? (
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={panelLabel}
        onClick={toggle}
        className="relative z-10 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-label text-ink transition-opacity hover:opacity-70 md:size-[max(2.75rem,1.5em)]"
      >
        <RowArrow className={open ? 'rotate-90' : undefined} />
      </button>
    ) : to !== undefined ? (
      <span aria-hidden="true" className="grid min-h-11 place-items-center text-label text-ink">
        <RowArrow className="group-hover/row:-rotate-45" />
      </span>
    ) : null

  return (
    <Tag ref={ref as Ref<never>} className={cx('border-b border-line', className)} {...(hasPanel ? rootProps : {})} {...rest}>
      <div className={cx('grid-row-cols relative items-start py-row-pad', stretched && 'group/row')}>
        <div className="min-w-0 pt-[0.15em] text-label text-ink [overflow-wrap:anywhere]">{label}</div>
        <div className={cx('min-w-0', layout === 'split' && 'lg:grid lg:grid-cols-[minmax(0,22.5vw)_minmax(0,1fr)] lg:gap-x-col-gap')}>
          <Title className={cx('min-w-0', titleClassName)}>
            {to !== undefined ? (
              <Link
                to={to}
                {...linkProps}
                className={cx(
                  // the underline stays inside the title's line: a huge title's line height is 0.9,
                  // so a lower one would run through the facts under it
                  'rounded-sm underline-offset-[0.06em] hover:underline',
                  stretched
                    ? "after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-500"
                    : // on a touch screen a one-line text-medium title is one 25 px line: 10 px more above
                      // and below makes the tap target 44 px or more; the negative margin keeps the layout
                      'pointer-coarse:inline-block pointer-coarse:py-2.5 pointer-coarse:-my-2.5',
                )}
              >
                {title}
              </Link>
            ) : (
              title
            )}
          </Title>
          {meta !== undefined && meta !== null && meta !== false ? (
            <div className={cx('mt-2 text-body', metaClassName, layout === 'split' && 'lg:mt-0 lg:pt-[0.2em]')}>{meta}</div>
          ) : null}
        </div>
        <div className="flex min-w-0 justify-end">{right}</div>
      </div>
      {hasPanel ? (
        <Panel ref={panelRef as Ref<never>} id={panelId} hidden={!visible} className={panelClassName}>
          {panel}
        </Panel>
      ) : null}
    </Tag>
  )
}
