import { useRef } from 'react'
import { QUOTES_APPROVED } from '../../config'
import { useStaggerIn } from '../../lib/motion'
import { STAGE_PRESETS, useStageSection } from '../stage'
import { DRAFT_LABEL, QUOTES, SHOW_DRAFTS, quotesMode } from './quoteRule'

/**
 * Two large quotes with their signatures (imdday's large About copy). Renders nothing on the live
 * site until both people approve the words (quotesMode); in development and in a review preview
 * build (VITE_PREVIEW=1, scripts/publish-preview.sh) they show with a label.
 *
 * The first line gates on build-time constants only (no props, no helper call), so before approval
 * the live site's build folds it to `return null` and drops QuotesSection, QUOTES and DRAFT_LABEL:
 * the unapproved words never ship in its public JavaScript. The props only pick a mode in tests.
 */
export function Quotes({ approved = QUOTES_APPROVED, dev = SHOW_DRAFTS }: { approved?: boolean; dev?: boolean }) {
  if (!QUOTES_APPROVED && !import.meta.env.DEV && import.meta.env.VITE_PREVIEW !== '1') return null
  const mode = quotesMode(approved, dev)
  if (mode === 'hidden') return null
  return <QuotesSection draft={mode === 'draft'} />
}

function QuotesSection({ draft }: { draft: boolean }) {
  const sectionRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  useStageSection(sectionRef, STAGE_PRESETS.quiet)
  useStaggerIn(listRef)
  return (
    <section ref={sectionRef} aria-label="Quotes" className="tg-home-pad pt-[calc(3.5rem+5vw)] pb-[calc(2rem+4vw)]">
      {draft ? (
        <p data-stage-ignore="" className="mb-8 inline-flex min-h-11 items-center rounded-full border border-dashed border-field bg-surface px-4 text-sm font-medium text-ink">
          {DRAFT_LABEL}
        </p>
      ) : null}
      <div ref={listRef} className="space-y-[calc(3rem+5vw)]">
        {QUOTES.map((q) => (
          <figure key={q.name} className="md:grid-row-cols">
            <blockquote className="min-w-0 md:col-span-2 md:col-start-2 md:row-start-1">
              <p className="text-large text-ink">“{q.text}”</p>
            </blockquote>
            <figcaption className="mt-6 text-body text-ink md:col-start-1 md:row-start-1 md:mt-[0.6em]">
              {q.name}, {q.role}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
