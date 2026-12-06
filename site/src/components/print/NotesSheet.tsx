/**
 * One lesson's notes on paper, like a teacher's handout: a header box, the
 * learning goals, then the notes section by section.
 *  - blank: fill-ins are writing lines, each worked example keeps its prompt
 *    and leaves ruled working space, checks have no answer, ponder prompts get
 *    three lines;
 *  - filled: every blank, step, check answer and reveal written in.
 *
 * The page's footer comes after the notes on screen; on paper a copy of it (`paperAfter`) closes the
 * last block instead, in one box with it. Chrome keeps a block with the one before it (break-before:
 * avoid) by breaking earlier, but from the page's level it never went back into the notes, so the
 * footer printed alone on the last page (the Unit 3 notes package, p25 of 25), as a workbook's did
 * (WorksheetSheet.tsx).
 */
import { useMemo, type ReactNode } from 'react'
import type { LessonLocation } from '../../content'
import { SITE_NAME } from '../../config'
import { lessonNumber } from '../course/courseHelpers'
import { CaretText } from '../lesson/CaretText'
import { NotesMarkdown } from '../lesson/NotesMarkdown'
import { exampleTitleTail, printBlocks, type NotesVariant, type PrintBlock } from '../lesson/notesText'
import { Tex } from '../math/MathText'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { keepNotesBlockWhole } from './printFit'
import { PrintText } from './PrintText'

export function NotesSheet({
  loc,
  variant,
  level = 1,
  className,
  paperAfter,
}: {
  loc: LessonLocation
  variant: NotesVariant
  level?: 1 | 2
  className?: string
  /** paper only: printed at the end of the last block and kept with it (the page's footer) */
  paperAfter?: ReactNode
}) {
  const { lesson, unit, course } = loc
  const blocks = useMemo(() => printBlocks(lesson.notesDoc ?? [], lesson.video?.chapters, variant), [lesson, variant])
  const Title = level === 1 ? 'h1' : 'h2'
  const sectionLevel = level === 1 ? 2 : 3
  const goals = lesson.goals ?? []
  const num = lessonNumber(unit, lesson)
  const paper = paperAfter ? <div className="hidden print:block break-before-avoid break-inside-avoid">{paperAfter}</div> : null
  const last = blocks.length - 1
  return (
    <article aria-labelledby={`notes-title-${lesson.id}`} className={className}>
      <header className="flex items-start justify-between gap-4 rounded-sm border-2 border-dashed border-ink px-4 py-3 break-inside-avoid">
        <div className="min-w-0">
          <Title id={`notes-title-${lesson.id}`} className="text-xl font-extrabold leading-tight text-ink sm:text-2xl">
            Lesson {num}: <CaretText text={lesson.title} />
          </Title>
          <p className="mt-1 text-sm text-muted">
            {[course.code, course.title].filter(Boolean).join(' · ')} · {variant === 'blank' ? 'Notes (blank)' : 'Notes (filled in)'}
          </p>
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className="font-semibold text-ink">Unit {unit.number}</p>
          <p className="text-muted">{SITE_NAME}</p>
        </div>
      </header>

      {goals.length > 0 ? (
        <section aria-label="Learning goals" className="mt-4 break-inside-avoid">
          <p className="text-sm font-bold uppercase tracking-[0.08em] text-ink">Learning goals</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[0.98rem] leading-snug text-ink">
            {goals.map((g) => (
              <li key={g}>
                <PrintText source={g} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {variant === 'blank' ? (
        <p className="mt-4 text-sm italic text-muted">Fill in the blanks and work each example in the space given while you watch the video.</p>
      ) : null}

      {blocks.length === 0 ? (
        <>
          <p className="mt-6 text-base text-muted">The written notes for this lesson are coming soon.</p>
          {paper}
        </>
      ) : (
        <div className="mt-5 space-y-4">
          {blocks.map((b, i) =>
            i === last && paper ? (
              // the last block and the footer's copy in one box, so they print on the same page: kept whole
              // with a block that is kept whole, otherwise kept with its last lines (the copy's break-before)
              <div key={b.id} className={keepNotesBlockWhole(b) ? 'break-inside-avoid' : undefined}>
                <PrintedBlock block={b} variant={variant} sectionLevel={sectionLevel} />
                {paper}
              </div>
            ) : (
              <PrintedBlock key={b.id} block={b} variant={variant} sectionLevel={sectionLevel} />
            ),
          )}
        </div>
      )}
    </article>
  )
}

/**
 * A little padding on paper at the top of a block that can start a page with maths in its first line
 * (a check, a "Think about it", each paragraph of the text), so a power raised above that line stays on
 * its own page instead of printing a speck at the foot of the page before (as the worksheet does,
 * WorksheetSheet.tsx). The boxed blocks (rules, examples, Remember) have padding inside their border.
 */
const PRINT_TOP = 'print:pt-1'
const PRINT_TOP_EACH = '*:print:pt-1'
/**
 * And at the foot of a check or a "Think about it", whose last line (a choice with a fraction) can end
 * right at the foot of the page: a denominator drawn a hair below its line printed a speck at the top
 * of the next page (Unit 2 notes package, Check 3 of L2.1 over p3 and p4).
 */
const PRINT_BOTTOM = 'print:pb-1'

/** `sectionLevel`: one below the sheet's title (h2 under the page's h1, h3 inside a unit package). */
export function PrintedBlock({ block, variant, sectionLevel }: { block: PrintBlock; variant: NotesVariant; sectionLevel: 2 | 3 }) {
  switch (block.kind) {
    case 'section': {
      const Heading = sectionLevel === 2 ? 'h2' : 'h3'
      return (
        <Heading className="mt-7 flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink pb-1 text-lg font-extrabold text-ink break-after-avoid">
          <span>
            <CaretText text={block.title} />
          </span>
          {block.t !== null ? <span className="text-sm font-semibold text-muted">Video {formatClock(block.t)}</span> : null}
        </Heading>
      )
    }
    case 'text':
      return <NotesMarkdown source={block.md} mode={variant} className={cx('text-[1.02rem] leading-relaxed text-ink', PRINT_TOP_EACH)} />
    case 'rule':
      return (
        <div className="rounded-md border-2 border-ink px-4 py-2.5 break-inside-avoid">
          <p className="text-sm font-bold text-ink">
            <CaretText text={block.title} />
          </p>
          <NotesMarkdown source={block.md} className="mt-1 leading-relaxed text-ink" />
        </div>
      )
    case 'remember':
      return (
        <div className="border-l-4 border-ink py-0.5 pl-3 break-inside-avoid">
          <p className="text-sm font-bold text-ink">Remember</p>
          <NotesMarkdown source={block.md} className="leading-relaxed text-ink" />
        </div>
      )
    case 'example':
      return (
        // keep an example on one page when it can fit (a long filled-in one may continue overleaf, never mid-step)
        <div className={cx('rounded-md border border-line-strong px-4 py-3', keepNotesBlockWhole(block) && 'break-inside-avoid')}>
          {/* "EXAMPLE" alone, or with the example's own title in its own case ("EXAMPLE 2: 3√x + 2/y = 4"):
              the title already starts with the word, and capitals would change its maths */}
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-bold text-ink">
            <span>
              <span className="uppercase tracking-[0.06em]">Example</span>
              <CaretText text={exampleTitleTail(block.title)} />
            </span>
            {block.t !== null ? <span className="font-semibold text-muted">Video {formatClock(block.t)}</span> : null}
          </p>
          <NotesMarkdown source={block.prompt} className="mt-1 font-medium leading-relaxed text-ink break-after-avoid" />
          {block.steps ? (
            <>
              <ol className="tg-print-steps mt-2">
                {block.steps.map((s, i) => (
                  <li key={i} className="py-1.5 break-inside-avoid">
                    <Tex latex={s.math} display className="tg-tex-left tg-accent" />
                    <NotesMarkdown source={s.why} className="pl-1 text-sm leading-snug text-muted" />
                  </li>
                ))}
              </ol>
              {block.answer ? (
                <p className="mt-2 flex flex-wrap items-baseline gap-2 rounded-sm border border-ink px-3 py-1.5">
                  <span className="text-sm font-bold text-ink">Answer:</span>
                  <Tex latex={block.answer} className="tg-accent" />
                </p>
              ) : null}
            </>
          ) : (
            <div aria-label="Space for your working" role="img" className="mt-1">
              {Array.from({ length: block.workLines }, (_, i) => (
                <div key={i} className="tg-work-line" />
              ))}
            </div>
          )}
        </div>
      )
    case 'check':
      return (
        <div className={cx('break-inside-avoid', PRINT_TOP, PRINT_BOTTOM)}>
          <p className="leading-relaxed text-ink">
            <span className="font-bold">Check {block.number}. </span>
            <NotesMarkdown block={false} source={block.prompt} />
          </p>
          <ol className="mt-1.5 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 print:grid-cols-2">
            {block.choices.map((c) => (
              <li key={c.id} className="flex items-start gap-2">
                <span
                  className={cx(
                    'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold',
                    c.correct ? 'tg-accent border-2 border-current' : 'border-ink text-ink',
                  )}
                >
                  {c.letter}
                </span>
                <span className="min-w-0 flex-1 leading-relaxed text-ink">
                  <NotesMarkdown block={false} source={c.label} />
                  {c.correct && c.why ? (
                    <span className="tg-accent mt-0.5 block text-sm">
                      <NotesMarkdown block={false} source={c.why} />
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )
    case 'ponder':
      return (
        <div className={cx('break-inside-avoid', PRINT_TOP, PRINT_BOTTOM)}>
          <p className="leading-relaxed text-ink">
            <span className="font-bold">Think about it. </span>
            <NotesMarkdown block={false} source={block.prompt} />
          </p>
          {block.reveal ? (
            <NotesMarkdown source={block.reveal} className="tg-accent mt-1 leading-relaxed" />
          ) : (
            <div aria-label="Space for your answer" role="img">
              {Array.from({ length: block.lines }, (_, i) => (
                <div key={i} className="tg-work-line" />
              ))}
            </div>
          )}
        </div>
      )
  }
}
