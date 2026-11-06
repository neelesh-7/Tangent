import type { CSSProperties, ReactNode } from 'react'
import { useVirtualKeyboardInset } from '../math/useVirtualKeyboardInset'
import { cx } from '../ui/cx'

/**
 * The Check / Next row. On phones it is pinned to the bottom of the screen
 * (above the tab bar, or above MathLive's on-screen keyboard when it is
 * open); from `sm` up it sits inline under the problem.
 */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  const keyboard = useVirtualKeyboardInset()
  const style = { '--tg-bar-bottom': keyboard > 0 ? `${keyboard}px` : 'var(--app-tabbar-h, 0px)' } as CSSProperties
  return (
    <>
      {/* keeps the last content clear of the pinned bar on phones */}
      <div aria-hidden="true" className="h-24 sm:hidden" />
      <div
        style={style}
        data-print-hide
        className={cx(
          'fixed inset-x-0 bottom-(--tg-bar-bottom) z-30 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-md',
          'pb-[max(0.75rem,calc(env(safe-area-inset-bottom)_-_var(--app-tabbar-h,0px)))]',
          'sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none',
          className,
        )}
      >
        <div className="mx-auto flex w-full max-w-[720px] items-center gap-3">{children}</div>
      </div>
    </>
  )
}
