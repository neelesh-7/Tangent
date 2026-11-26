import type { ReactNode } from 'react'
import type { Lesson } from '../../content/types'
import { notesPrintHref, worksheetHref } from '../print/printPaths'
import { CheckIcon, ExternalLinkIcon, FileIcon, PencilIcon, PrinterIcon } from '../ui/Icon'

/**
 * The four printables for a lesson, in the lesson's opened row on the unit page (owner: the lesson
 * page no longer has a resources box). Underlined links in the text colour (white on grey and on
 * graphite), each a 44 px target; each opens in a new tab, and the browser's print dialog also saves
 * a PDF. Anything not available yet is left out. No background of its own: on the unit page it sits
 * over the 3D ring, so its text is ink (checked against the covers), never muted.
 */
export function LessonResourceLinks({ lesson, className }: { lesson: Lesson; className?: string }) {
  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0
  const hasSheet = (lesson.practice?.items.length ?? 0) > 0
  const links: { label: string; href: string; icon: ReactNode }[] = []
  if (hasNotes) {
    links.push({ label: 'Notes (blank)', href: notesPrintHref(lesson.id, 'blank'), icon: <FileIcon size={16} /> })
    links.push({ label: 'Notes (filled in)', href: notesPrintHref(lesson.id, 'filled'), icon: <FileIcon size={16} /> })
  }
  if (hasSheet) {
    links.push({ label: 'Worksheet', href: worksheetHref(lesson.id), icon: <PencilIcon size={16} /> })
    links.push({ label: 'Solutions', href: worksheetHref(lesson.id, { solutions: true }), icon: <CheckIcon size={16} /> })
  }
  if (links.length === 0) return null
  return (
    <div className={className}>
      <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.12em] text-ink">
        <PrinterIcon size={15} />
        Resources
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-6">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.href}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm text-body text-ink underline decoration-1 underline-offset-[0.22em] transition-[text-decoration-color] hover:decoration-2"
            >
              <span aria-hidden="true">{l.icon}</span>
              {l.label}
              <ExternalLinkIcon size={14} />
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
