import { useId, useRef, type ReactNode } from 'react'
import { FEATURES } from '../../config'
import { STAGE_PRESETS, useStageSection } from '../stage'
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
      title: 'Practice',
      points: [
        { lead: 'Practice that shows you why', rest: ' an answer is wrong, then the full solution.' },
        { lead: 'A timed test for each unit', rest: ' and a practice exam over every recorded lesson, with your marks and every solution when you hand it in.' },
        { lead: 'Review built from your own mistakes', rest: ', with new numbers, plus quick check-ins on questions you got right a while ago so they stay with you for the exam.' },
        { lead: 'Results that show what to go over', rest: ': your marks in each Ontario achievement category and, for anything you missed, the moment in the video to rewatch.' },
        accounts
          ? { lead: 'Your progress saves in this browser.', rest: ' An optional account (no email needed) syncs it everywhere you sign in.' }
          : { lead: 'Your progress saves in this browser.', rest: ' No sign-up needed.' },
      ],
    },
  ]
}

/**
 * "How Tangent works" (imdday's two columns): Learn and Practice, side by side on wide screens and
 * stacked on phones. The columns are text a student reads, so they stay still (only the section's
 * title drifts, SectionTitle; docs/REDESIGN.md). The ring stays greyscale and dim behind the
 * reading, its plates fanned out in a helix of their own (STAGE_PRESETS.helix).
 */
export function HowItWorks() {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  useStageSection(sectionRef, STAGE_PRESETS.helix)

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(2rem+3vw)]">
      <SectionTitle id={titleId}>How Tangent works</SectionTitle>
      <div className="mt-[calc(1.5rem+2vw)] grid gap-x-col-gap gap-y-12 md:grid-cols-2">
        {columns(FEATURES.accounts).map((col) => (
          <div key={col.title} className="min-w-0">
            {/* under the section's medium title, the columns' names are small capitals (owner, Nov 28: smaller titles) */}
            <h3 className="font-sans text-sm font-medium uppercase tracking-[0.12em] text-ink">{col.title}</h3>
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
    </section>
  )
}
