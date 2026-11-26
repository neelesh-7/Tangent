import { ChartIcon, GridIcon, HomeIcon, TargetIcon, type IconComponent } from '../ui/Icon'

export interface NavItem {
  to: string
  label: string
  /** shorter label for the mobile tab bar */
  short: string
  /**
   * The letter the desktop header keeps when it collapses after scrolling: the first letter of a
   * word in `label` ("P" for "My progress"). The rest of the label folds away but stays in the link,
   * so its accessible name is always the full label.
   */
  initial: string
  icon: IconComponent
  /** whether this item is active for a pathname */
  match: (pathname: string) => boolean
}

const home: NavItem = { to: '/', label: 'Home', short: 'Home', initial: 'H', icon: HomeIcon, match: (p) => p === '/' }
const unitsItem: NavItem = {
  to: '/units',
  label: 'Units',
  short: 'Units',
  initial: 'U',
  icon: GridIcon,
  match: (p) => p === '/units' || p.startsWith('/course/'),
}
const progress: NavItem = {
  to: '/progress',
  label: 'My progress',
  short: 'Progress',
  initial: 'P',
  icon: ChartIcon,
  match: (p) => p.startsWith('/progress'),
}
const review: NavItem = {
  to: '/review',
  label: 'Review',
  short: 'Review',
  initial: 'R',
  icon: TargetIcon,
  match: (p) => p.startsWith('/review'),
}

/** Header nav (desktop): the logo covers Home. */
export const HEADER_NAV: NavItem[] = [unitsItem, progress, review]

/** Bottom tab bar (mobile): Home, Units, Review, Progress. */
export const TAB_NAV: NavItem[] = [home, unitsItem, review, progress]

/**
 * Splits a label around the letter the collapsed header keeps: [before, letter, after], where
 * `letter` starts a word of `label` and matches `initial` (ignoring case). "My progress" with "P"
 * gives ["My ", "p", "rogress"]. Joined again the parts are always the label itself. A label with
 * no such word keeps its own first letter.
 */
export function foldLabel(label: string, initial: string): [before: string, letter: string, after: string] {
  const want = initial.trim().slice(0, 1).toLowerCase()
  for (let i = 0; i < label.length; i++) {
    const startsWord = i === 0 || /\s/.test(label[i - 1])
    if (startsWord && label[i].toLowerCase() === want) return [label.slice(0, i), label[i], label.slice(i + 1)]
  }
  return ['', label.slice(0, 1), label.slice(1)]
}
