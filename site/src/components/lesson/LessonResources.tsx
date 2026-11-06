import type { ReactNode } from 'react'
import type { Lesson } from '../../content/types'
import { notesPrintHref, worksheetHref } from '../print/printPaths'
import { cx } from '../ui/cx'
import { CheckIcon, ExternalLinkIcon, FileIcon, PencilIcon, PrinterIcon } from '../ui/Icon'

/**
 * The four printables for a lesson, as one compact row on its card on the unit page (owner: the
 * lesson page no longer has a resources box). Each opens in a new tab; the browser's print dialog
 * also saves a PDF. Anything not available yet is left out.
 */
export function LessonResourceLinks({ lesson, className }: { lesson: Lesson; className?: string }) {
  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0
  const hasSheet = (lesson.practice?.items.length ?? 0) > 0
  const links: { label: string; href: string; icon: ReactNode }[] = []
  if (hasNotes) {
    links.push({ label: 'Notes (blank)', href: notesPrintHref(lesson.id, 'blank'), icon: <FileIcon size={15} /> })
    links.push({ label: 'Notes (filled in)', href: notesPrintHref(lesson.id, 'filled'), icon: <FileIcon size={15} /> })
  }
  if (hasSheet) {
    links.push({ label: 'Worksheet', href: worksheetHref(lesson.id), icon: <PencilIcon size={15} /> })
    links.push({ label: 'Solutions', href: worksheetHref(lesson.id, { solutions: true }), icon: <CheckIcon size={15} /> })
  }
  if (links.length === 0) return null
  return (
    <div className={cx('border-t border-line bg-surface p-4 sm:px-5', className)}>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-muted">
        <PrinterIcon size={14} />
        Resources
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.href}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold text-ink transition-colors hover:border-brand-400 hover:bg-brand-50 pointer-coarse:min-h-11"
            >
              <span aria-hidden="true" className="text-muted">
                {l.icon}
              </span>
              {l.label}
              <ExternalLinkIcon size={13} className="text-faint" />
              <span className="sr-only">
                : {lesson.title} (opens in a new tab)
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
