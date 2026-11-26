import { useId, useRef, type ReactNode } from 'react'
import { FEATURES } from '../../config'
import { useParallax } from '../../lib/motion'
import { STAGE_PRESETS, useStageSection } from '../stage'
import { TangentPlot } from '../ui/TangentPlot'
import { SectionTitle } from './SectionTitle'

interface Point {
  lead: string
  rest: ReactNode
}

/**
 * Only what the site really does (each line matches a feature on the lesson, practice, test,
 * review, progress and account pages). Progress saving depends on whether accounts are on.
 */
function columns(accounts: boolean): { title: string; points: Point[] }[] {
  return [
    {
      title: 'Learn',
      points: [
        { lead: 'Short video lessons', rest: ' with chapters and captions.' },
        { lead: 'Notes and a transcript', rest: ' under each video.' },
        { lead: 'Printable notes', rest: ', blank or filled in, and a worksheet with solutions for each lesson.' },
        { lead: 'A notes package and a workbook', rest: ' for each unit, ready to print.' },
      ],
    },
    {
      title: 'Practise',
      points: [
        { lead: 'Practice that shows you why', rest: ' an answer is wrong, then the full solution.' },
        { lead: 'A timed test for each unit', rest: ' and a practice exam over every recorded lesson, with your marks and every solution when you hand it in.' },
        { lead: 'Review built from your own mistakes', rest: ', with fresh numbers, and spaced review so skills stick for the exam.' },
        { lead: 'A mastery level for every skill', rest: ', from Attempted to Mastered, and mastery challenges once you’re ready.' },
        accounts
          ? { lead: 'Your progress saves in this browser.', rest: ' An optional account (no email needed) syncs it everywhere you sign in.' }
          : { lead: 'Your progress saves in this browser.', rest: ' No sign-up needed.' },
      ],
    },
  ]
}

/**
 * "How Tangent works" (imdday's two columns): Learn and Practise, then the live tangent-line graph
 * with its caption in the label column. On wide screens the graph drifts a little as the page
 * scrolls (parallax, 1024 px and up, never with motion reduced); the two columns are text a student
 * reads, so they stay still (docs/REDESIGN.md). The ring stays greyscale, larger and quieter behind
 * the reading.
 */
export function HowItWorks() {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const driftRef = useRef<HTMLDivElement>(null)
  useStageSection(sectionRef, { ...STAGE_PRESETS.quiet, set: 'mono' })
  useParallax(driftRef, { media: '(min-width: 1024px)' })

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(2rem+3vw)]">
      <SectionTitle id={titleId}>How Tangent works</SectionTitle>
      <div ref={driftRef}>
        <div className="mt-[calc(1.5rem+2vw)] grid gap-x-col-gap gap-y-12 md:grid-cols-2">
          {columns(FEATURES.accounts).map((col) => (
            <div key={col.title} className="min-w-0">
              <h3 className="text-medium text-ink">{col.title}</h3>
              <ul className="mt-5 border-t border-line">
                {col.points.map((p) => (
                  <li key={p.lead} className="border-b border-line py-3.5 text-body text-ink">
                    <strong className="font-medium">{p.lead}</strong>
                    {p.rest}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* the graph in the wide column, its caption in the label column beside it (under it on phones) */}
        <div className="mt-[calc(2.5rem+3vw)] md:grid-row-cols md:items-end">
          <div data-speed="0.95" data-stage-ignore="" className="min-w-0 max-w-[40rem] md:col-span-2 md:col-start-2 md:row-start-1">
            <TangentPlot />
          </div>
          <p className="mt-3 text-sm text-ink md:col-start-1 md:row-start-1 md:mt-0">
            The derivative is the slope of the tangent line. <span className="hidden pointer-fine:inline">Move your mouse over the graph.</span>
            <span className="pointer-fine:hidden">Drag across the graph.</span>
          </p>
        </div>
      </div>
    </section>
  )
}
