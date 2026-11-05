import type { ReactNode } from 'react'
import type { Lesson } from '../../content/types'
import { questionCount } from '../course/courseHelpers'
import { notesPrintHref, worksheetHref } from '../print/printPaths'
import { cx } from '../ui/cx'
import { CheckIcon, ExternalLinkIcon, FileIcon, PencilIcon, PrinterIcon } from '../ui/Icon'
import { defaultSetNumber } from './sheetSeed'

interface Slot {
  label: string
  sub: string
  href: string | null
  icon: ReactNode
}

/**
 * Jensen's four printable slots, always in this order with these labels. A
 * slot that isn't available yet stays visible, disabled, with "Coming soon",
 * so the pattern is the same on every lesson. Each opens in a new tab; the
 * browser's print dialog also saves a PDF.
 */
export function LessonResources({ lesson, className }: { lesson: Lesson; className?: string }) {
  const hasNotes = (lesson.notesDoc?.length ?? 0) > 0
  const hasSheet = (lesson.practice?.items.length ?? 0) > 0
  const set = defaultSetNumber(lesson.id)
  const n = questionCount(lesson.practice)
  const slots: Slot[] = [
    { label: 'Notes (blank)', sub: 'Print and fill in while you watch', href: hasNotes ? notesPrintHref(lesson.id, 'blank') : null, icon: <FileIcon size={18} /> },
    { label: 'Notes (filled in)', sub: 'Every blank and example done', href: hasNotes ? notesPrintHref(lesson.id, 'filled') : null, icon: <FileIcon size={18} /> },
    { label: 'Worksheet', sub: `${n} questions · set ${set}`, href: hasSheet ? worksheetHref(lesson.id) : null, icon: <PencilIcon size={18} /> },
    {
      label: 'Worksheet solutions',
      sub: `Answers and worked steps · set ${set}`,
      href: hasSheet ? worksheetHref(lesson.id, { solutions: true }) : null,
      icon: <CheckIcon size={18} />,
    },
  ]
  return (
    <section aria-labelledby="lesson-resources" className={cx('rounded-card border border-line bg-surface p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="lesson-resources" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
          Lesson resources
        </h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
          <PrinterIcon size={15} />
          PDF / print
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {slots.map((s) => (
          <li key={s.label} className="flex">
            {s.href ? (
              <a
                href={s.href}
                target="_blank"
                rel="noopener"
                className="group flex w-full flex-col gap-2 rounded-xl border border-line px-3 py-2.5 transition-colors hover:border-brand-400 hover:bg-brand-50"
              >
                <span className="flex items-center justify-between gap-2">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted transition-colors group-hover:bg-surface group-hover:text-brand-ink">
                    {s.icon}
                  </span>
                  <ExternalLinkIcon size={14} className="text-faint" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-ink">{s.label}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">{s.sub}</span>
                </span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <div aria-disabled="true" className="flex w-full flex-col gap-2 rounded-xl border border-dashed border-line-strong px-3 py-2.5 opacity-70">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-faint">
                  {s.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-muted">{s.label}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">Coming soon</span>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
