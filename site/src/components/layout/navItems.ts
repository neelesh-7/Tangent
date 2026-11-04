import { ChartIcon, GridIcon, HomeIcon, TargetIcon, type IconComponent } from '../ui/Icon'

export interface NavItem {
  to: string
  label: string
  /** shorter label for the mobile tab bar */
  short: string
  icon: IconComponent
  /** whether this item is active for a pathname */
  match: (pathname: string) => boolean
}

const home: NavItem = { to: '/', label: 'Home', short: 'Home', icon: HomeIcon, match: (p) => p === '/' }
const coursesItem: NavItem = {
  to: '/courses',
  label: 'Courses',
  short: 'Courses',
  icon: GridIcon,
  match: (p) => p === '/courses' || p.startsWith('/course/'),
}
const progress: NavItem = {
  to: '/progress',
  label: 'My progress',
  short: 'Progress',
  icon: ChartIcon,
  match: (p) => p.startsWith('/progress'),
}
const review: NavItem = { to: '/review', label: 'Review', short: 'Review', icon: TargetIcon, match: (p) => p.startsWith('/review') }

/** Header nav (desktop): the logo covers Home. */
export const HEADER_NAV: NavItem[] = [coursesItem, progress, review]

/** Bottom tab bar (mobile): Home, Courses, Review, Progress. */
export const TAB_NAV: NavItem[] = [home, coursesItem, review, progress]
