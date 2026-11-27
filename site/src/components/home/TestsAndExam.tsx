import { useId, useRef } from 'react'
import type { Course } from '../../content/types'
import { useStaggerIn } from '../../lib/motion'
import type { ProgressState } from '../../lib/progress/types'
import { AFTER_BROWSE, STAGE_PRESETS, useStageSection } from '../stage'
import { LockIcon } from '../ui/Icon'
import { Row, RowList } from '../ui/Rows'
import { SectionTitle } from './SectionTitle'
import { testRows } from './testRows'

/**
 * "Tests and exam", for every visitor (imdday's timetable): one row per unit test, then the course
 * exam and the mastery challenge. The left column says how long each takes; the title links to it
 * (the whole row is the link); its facts and the learner's best result sit beside the title on
 * wide screens. A locked row is not a link. The ring turns greyscale here.
 */
export function TestsAndExam({ course, progress }: { course: Course; progress: ProgressState }) {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLElement>(null)
  // it comes right after the browse section (or Keep going): a longer blend, so the covers turn calmly from facing the viewer
  useStageSection(sectionRef, STAGE_PRESETS.mono, AFTER_BROWSE)
  const rows = testRows(course, progress)
  useStaggerIn(listRef, { deps: [rows.length] })

  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(3.5rem+4vw)] pb-[calc(2rem+3vw)]">
      <SectionTitle id={titleId}>Tests and exam</SectionTitle>
      <RowList ref={listRef} as="ul" className="mt-[calc(1.5rem+2vw)]">
        {rows.map((row) => (
          <Row
            key={row.key}
            label={row.label}
            title={row.title}
            to={row.href ?? undefined}
            stretch
            layout="split"
            aside={
              row.href ? undefined : (
                <span className="grid min-h-11 place-items-center text-label text-ink">
                  <LockIcon size={20} className="size-[0.8em]" />
                </span>
              )
            }
            metaClassName="text-ink"
            meta={
              <>
                {row.facts.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
                {row.status ? <span className="mt-1 block font-medium">{row.status}</span> : null}
              </>
            }
          />
        ))}
      </RowList>
    </section>
  )
}
