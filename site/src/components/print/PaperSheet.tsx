import type { ReactNode } from 'react'
import { cx } from '../ui/cx'

/**
 * The sheet of paper on a print page. Only this part is paper: .tg-worksheet and .tg-sheet pin black
 * on white (../problem/worksheet.css), and in print the sheet's margins, padding, border, width cap
 * and shadow all go (it fills the page). On screen it lies on the page frame (PrintFrame) like a print
 * preview: white, with square-ish corners, a soft shadow and a gutter on a phone.
 *
 * `notes`: the lesson notes and unit packages, which print on the 18 mm "tg-notes" page (print.css).
 */
export function PaperSheet({ notes = false, className, children }: { notes?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cx('tg-worksheet text-ink', notes && 'tg-notes-print')}>
      <main
        className={cx(
          'tg-sheet mx-auto my-6 max-w-[min(52rem,calc(100%-1.5rem))] rounded-sm bg-surface shadow-lift sm:my-10 sm:max-w-[min(52rem,calc(100%-3rem))]',
          className,
        )}
      >
        {children}
      </main>
    </div>
  )
}

/**
 * The screen around a printable: the site's own page (its grey theme, which useLightPaper keeps
 * print pages in), with the toolbar on top and the paper sheet, or a message, under it. In print it
 * turns white and the toolbar hides, so only the sheet comes out (print.css).
 */
export function PrintFrame({ notes = false, children }: { notes?: boolean; children: ReactNode }) {
  return <div className={cx('tg-print-frame min-h-dvh bg-canvas text-ink', notes && 'tg-notes-print')}>{children}</div>
}
