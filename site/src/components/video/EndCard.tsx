import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '../ui/cx'
import { ArrowRightIcon, PencilIcon, RotateIcon, StopwatchIcon } from '../ui/Icon'

export interface EndCardAction {
  to: string
  /** e.g. "~12 questions · ~20 min" */
  meta: string
}

export interface EndCardProps {
  practice?: EndCardAction
  /** the unit test, when this lesson's unit has one available */
  unitTest?: EndCardAction & { title?: string }
  /** shown in place of the unit test when there isn't one */
  next?: { to: string; title: string }
  onReplay: () => void
}

/**
 * What the player shows when the video ends: "Nice work — now practice it"
 * with Practice, then the unit test (or the next lesson when the unit test
 * isn't available), plus Replay. Sized with container queries so it fits a
 * phone-width player as well as fullscreen.
 *
 * Its controls always sit on the end screen's black/75 scrim (Html5Player), a mid-to-dark grey over
 * the last frame, so their focus outline is white (10:1 or more there), not player-focus (#767676,
 * under 3:1 on that grey).
 *
 * It fits above the seek bar's 44 px target without scrolling at any player width (the box it gets
 * ends there: 0.5625 of the width less 102 px tall on a phone). Below 448 px the tiles keep one row
 * (Replay as an icon) with their detail on two lines at most, 86 px in all; below 336 px the detail
 * takes one line (72 px), and below 320 px the heading is left to screen readers (52 px). The sums
 * are in playerLayout.test.ts.
 */
export function EndCard({ practice, unitTest, next, onReplay }: EndCardProps) {
  return (
    <div className="flex w-full max-w-2xl flex-col items-center text-center">
      <p className="font-display text-base font-bold leading-tight text-white @max-xs:sr-only @md:text-xl @3xl:text-3xl @6xl:text-4xl">
        {practice ? 'Nice work. Now practice it' : 'Nice work'}
      </p>
      {practice ? (
        <p className="mt-1 hidden text-sm text-white/70 @lg:block @3xl:text-base">Same steps as the video, with instant feedback.</p>
      ) : null}
      <div className="mt-2 flex w-full flex-wrap items-stretch justify-center gap-2 @md:mt-4 @3xl:mt-6 @3xl:gap-3">
        {practice ? (
          <Tile to={practice.to} primary icon={<PencilIcon size={18} />} title="Practice" meta={practice.meta} />
        ) : null}
        {unitTest ? (
          <Tile to={unitTest.to} primary={!practice} icon={<StopwatchIcon size={18} />} title={unitTest.title ?? 'Unit test'} meta={unitTest.meta} />
        ) : next ? (
          <Tile to={next.to} primary={!practice} icon={<ArrowRightIcon size={18} />} title="Next lesson" meta={next.title} />
        ) : null}
        <button
          type="button"
          onClick={onReplay}
          aria-label="Replay video"
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-white/90 ring-1 ring-white/20 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white @3xl:px-4 @3xl:text-base"
        >
          <RotateIcon size={17} />
          <span className="hidden @md:inline">Replay</span>
        </button>
      </div>
    </div>
  )
}

function Tile({ to, icon, title, meta, primary }: { to: string; icon: ReactNode; title: string; meta: string; primary?: boolean }) {
  return (
    <Link
      to={to}
      className={cx(
        'group flex min-h-11 min-w-0 flex-1 basis-28 @max-xs:basis-24 items-center gap-2.5 rounded-xl px-2.5 py-1.5 @md:px-3 text-left transition-[background-color,transform] duration-150 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white @md:max-w-64 @md:py-2 @3xl:max-w-72 @3xl:gap-3 @3xl:px-4 @3xl:py-3',
        primary ? 'bg-player-accent text-player-on-accent hover:bg-player-accent/85' : 'bg-black/60 text-white ring-1 ring-inset ring-white/40 hover:bg-black/75',
      )}
    >
      <span
        aria-hidden="true"
        className={cx('hidden size-8 shrink-0 place-items-center rounded-lg @md:grid @3xl:size-10', primary ? 'bg-black/[0.08]' : 'bg-white/15')}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-tight @3xl:text-base">{title}</span>
        {/* black at 70 percent on the white tile (#4d4d4d, 8:1), white at 80 percent on the dark one (8:1 or more) */}
        {/* one line below 336 px, two at most up to 448 (a long next-lesson title), one from there */}
        <span
          className={cx(
            'block text-[0.7rem] font-medium leading-tight @max-[21rem]:truncate @min-[21rem]:@max-md:line-clamp-2 @md:truncate @md:text-xs @3xl:text-sm',
            primary ? 'text-player-on-accent/70' : 'text-white/80',
          )}
        >
          {meta}
        </span>
      </span>
      <ArrowRightIcon size={16} className="hidden shrink-0 opacity-70 transition-transform group-hover:translate-x-0.5 @lg:block" />
    </Link>
  )
}
