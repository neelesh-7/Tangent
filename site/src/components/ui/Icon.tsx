import type { ReactNode, SVGProps } from 'react'

/**
 * Inline SVG icon set (24 × 24 grid, 1.9 px round strokes, currentColor).
 * Decorative by default (aria-hidden). Pass `title` to make an icon
 * meaningful on its own (it then gets role="img" and an accessible name).
 */
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  /** pixel size (width = height); default 20 */
  size?: number
  /** accessible name; omit for decorative icons */
  title?: string
}

export type IconComponent = (props: IconProps) => ReactNode

/** Shared <svg> wrapper for every icon. */
function IconBase({ size = 20, title, className, strokeWidth = 1.9, filled, children, ...rest }: IconProps & { filled?: boolean; children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `shrink-0 ${className}` : 'shrink-0'}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <IconBase {...props} filled>
      <path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.4-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8Z" />
    </IconBase>
  )
}

export function PauseIcon(props: IconProps) {
  return (
    <IconBase {...props} filled>
      <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
      <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
    </IconBase>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </IconBase>
  )
}

export function XIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </IconBase>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </IconBase>
  )
}

export function StopwatchIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V10M9.5 2.5h5M19 6.5l-1.5 1.5" />
    </IconBase>
  )
}

export function FlagIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 21V4m0 0h11l-1.8 4L16 12H5" />
    </IconBase>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m9.5 6 6 6-6 6" />
    </IconBase>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m14.5 6-6 6 6 6" />
    </IconBase>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m6 9.5 6 6 6-6" />
    </IconBase>
  )
}

export function ChevronUpIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m6 14.5 6-6 6 6" />
    </IconBase>
  )
}

export function LockIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
      <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" />
    </IconBase>
  )
}

export function BookIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h4.5A2.5 2.5 0 0 1 12 6.5V20a2 2 0 0 0-2-2H4.5Zm15 0A1.5 1.5 0 0 0 18 4h-4.5A2.5 2.5 0 0 0 12 6.5V20a2 2 0 0 1 2-2h5.5Z" />
    </IconBase>
  )
}

export function ChartIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 20h16M7 16.5v-5M12 16.5V7M17 16.5v-8" />
    </IconBase>
  )
}

export function SparkleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5c.5 4.2 2.3 6 6.5 6.5-4.2.5-6 2.3-6.5 6.5-.5-4.2-2.3-6-6.5-6.5 4.2-.5 6-2.3 6.5-6.5ZM18.5 15.5c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5Z" />
    </IconBase>
  )
}

export function RotateIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.8h3.8" />
    </IconBase>
  )
}

export function MenuIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </IconBase>
  )
}

export function SunIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </IconBase>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />
    </IconBase>
  )
}

export function MonitorIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16.5V20" />
    </IconBase>
  )
}

export function PrinterIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 9V3.5h10V9" />
      <rect x="3.5" y="9" width="17" height="8" rx="2" />
      <path d="M7 14.5h10v6H7z" />
    </IconBase>
  )
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5" />
    </IconBase>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M19 12H5m5.5-5.5L5 12l5.5 5.5" />
    </IconBase>
  )
}

export function HomeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19Z" />
    </IconBase>
  )
}

export function GridIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </IconBase>
  )
}

export function TargetIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.6" fill="currentColor" />
    </IconBase>
  )
}

export function PencilIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 19.5 5.5 15 15.8 4.7a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L9 18.5Zm9-12.5 3.5 3.5" />
    </IconBase>
  )
}

export function VolumeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3Z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </IconBase>
  )
}

export function VolumeOffIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3Z" />
      <path d="m16 9.5 5 5m0-5-5 5" />
    </IconBase>
  )
}

export function CaptionsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6" />
    </IconBase>
  )
}

export function FullscreenIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9m6 0h3.5A1.5 1.5 0 0 1 20 5.5V9m0 6v3.5a1.5 1.5 0 0 1-1.5 1.5H15m-6 0H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    </IconBase>
  )
}

export function ExitFullscreenIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4m16 0h-3.5A1.5 1.5 0 0 1 15 7.5V4m0 16v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20" />
    </IconBase>
  )
}

export function PipIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <rect x="12" y="11.5" width="6.5" height="5" rx="1" fill="currentColor" stroke="none" />
    </IconBase>
  )
}

/** A speedometer: playback speed. */
export function GaugeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5.04 18.88a8.5 8.5 0 1 1 13.92 0M12 14l3.55-4.2" />
      <circle cx="12" cy="14" r="1.2" fill="currentColor" stroke="none" />
    </IconBase>
  )
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14 4h6v6m0-6-8.5 8.5M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
    </IconBase>
  )
}

export function UserIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </IconBase>
  )
}

export function FileIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8Zm0 0V8h4.5M9 13h6M9 16.5h4" />
    </IconBase>
  )
}

export function ListIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
    </IconBase>
  )
}

export function InfoIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8h.01" />
    </IconBase>
  )
}

export function AlertIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4 2.8 19.5h18.4Zm0 6v4.5m0 2.8h.01" />
    </IconBase>
  )
}

export function CircleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
    </IconBase>
  )
}

export function BoltIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M13 3 5 13.5h6L10.5 21 19 10.5h-6Z" />
    </IconBase>
  )
}

export function KeyboardIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9" />
    </IconBase>
  )
}

export function SkipBackIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M11 7 5 12l6 5ZM19 7l-6 5 6 5Z" />
    </IconBase>
  )
}

export function SkipForwardIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m13 7 6 5-6 5ZM5 7l6 5-6 5Z" />
    </IconBase>
  )
}

export function GraduationIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5ZM6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11M21.5 9v5" />
    </IconBase>
  )
}

/** A six-tooth gear: settings. A closed toothed outline, so it never reads as a sun (SunIcon is rays). */
export function CogIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9.98 5.4 10.21 2.77A9.4 9.4 0 0 1 13.79 2.77L14.02 5.4A6.9 6.9 0 0 1 16.71 6.95L19.09 5.83A9.4 9.4 0 0 1 20.89 8.94L18.72 10.45A6.9 6.9 0 0 1 18.72 13.55L20.89 15.06A9.4 9.4 0 0 1 19.09 18.17L16.71 17.05A6.9 6.9 0 0 1 14.02 18.6L13.79 21.23A9.4 9.4 0 0 1 10.21 21.23L9.98 18.6A6.9 6.9 0 0 1 7.29 17.05L4.91 18.17A9.4 9.4 0 0 1 3.11 15.06L5.28 13.55A6.9 6.9 0 0 1 5.28 10.45L3.11 8.94A9.4 9.4 0 0 1 4.91 5.83L7.29 6.95A6.9 6.9 0 0 1 9.98 5.4Z" />
      <circle cx="12" cy="12" r="2.9" />
    </IconBase>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </IconBase>
  )
}

/** Unit test marker (the Up next card). */
export function StarIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m12 3.6 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.62 6.9 19.3l.98-5.68L3.75 9.6l5.7-.83Z" />
    </IconBase>
  )
}

export function LayersIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m12 3.5 9 4.75-9 4.75-9-4.75Z" />
      <path d="m3 12.25 9 4.75 9-4.75M3 16.25 12 21l9-4.75" />
    </IconBase>
  )
}

export function BellIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z" />
      <path d="M10 21a2.2 2.2 0 0 0 4 0" />
    </IconBase>
  )
}

export function PlusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  )
}

export function UploadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9M4.5 15.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5" />
    </IconBase>
  )
}

export function UsersIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.3" />
    </IconBase>
  )
}

export function EyeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </IconBase>
  )
}

/** A pulse line: activity, live counts. */
export function ActivityIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 12h4l3-7 4 14 3-7h4" />
    </IconBase>
  )
}

/** Two chevrons pointing right: show a sidebar (turned half round, hide it). */
export function ChevronsRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5.5 6 6 6-6 6M12.5 6l6 6-6 6" />
    </IconBase>
  )
}

/** A line rising to the right, ending in an arrowhead: a count went up. */
export function TrendUpIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m3 16.5 6-6 4 4 8-8M15 6.5h6v6" />
    </IconBase>
  )
}

/** A line falling to the right, ending in an arrowhead: a count went down. */
export function TrendDownIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m3 7.5 6 6 4-4 8 8M15 17.5h6v-6" />
    </IconBase>
  )
}

/** A tick in a circle: done for good (a published lesson). */
export function CheckCircleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.3 2.4 2.4 4.8-5" />
    </IconBase>
  )
}

export function LogOutIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10 16.5 5.5 12 10 7.5M5.5 12H15" />
    </IconBase>
  )
}

/** Spinning indicator for loading states. Decorative; pair with visible or sr-only text. */
export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className ? `shrink-0 animate-spin ${className}` : 'shrink-0 animate-spin'}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
