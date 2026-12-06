import { Fragment, useMemo } from 'react'
import { unitIdFromKey } from '../content'
import { useParams, useSearchParams } from 'react-router-dom'
import { SITE_NAME } from '../config'
import { courses, getLesson, type LessonLocation } from '../content/index'
import type { Course, Unit } from '../content/types'
import { lessonNumber, paths } from '../components/course/courseHelpers'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { CaretText } from '../components/lesson/CaretText'
import { defaultSetNumber, parseSeed } from '../components/lesson/sheetSeed'
import { MathText } from '../components/math/MathText'
import { NotesSheet } from '../components/print/NotesSheet'
import { PaperSheet, PrintFrame } from '../components/print/PaperSheet'
import { parseUnitPrintKind, unitPrintHref, UNIT_PRINT_KINDS, type UnitPrintKind } from '../components/print/printPaths'
import { PrintText } from '../components/print/PrintText'
import { PrintToolbar } from '../components/print/PrintToolbar'
import { useLightPaper } from '../components/print/useLightPaper'
import { WorksheetSheet } from '../components/print/WorksheetSheet'
import { Button } from '../components/ui/Button'
import { cx } from '../components/ui/cx'
import { EmptyState } from '../components/ui/EmptyState'
import { ClockIcon } from '../components/ui/Icon'
import { useSlugRedirect } from './slugRedirect'
import '../components/problem/worksheet.css'
import '../components/print/print.css'

const KIND_TITLE: Record<UnitPrintKind, string> = {
  notes: 'Notes package',
  'notes-filled': 'Notes package (filled in)',
  workbook: 'Workbook',
  'workbook-solutions': 'Workbook solutions',
}

const KIND_SHORT: Record<UnitPrintKind, string> = {
  notes: 'Notes',
  'notes-filled': 'Notes (filled in)',
  workbook: 'Workbook',
  'workbook-solutions': 'Workbook solutions',
}

const UNIT_FOOTER = 'mt-12 border-t border-line pt-3 text-xs text-muted'

function findUnit(unitId: string): { course: Course; unit: Unit } | undefined {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === unitId)
    if (unit) return { course, unit }
  }
  return undefined
}

/**
 * /print/unit/:unitId?kind=notes|notes-filled|workbook|workbook-solutions:
 * every READY lesson of a unit in one printable package (no app chrome): a
 * cover with the contents and learning goals, then each lesson's notes or
 * worksheet on its own pages. Workbooks use one fixed set number per unit
 * (shown on the cover) so a class can print identical copies. An old link with the unit's id moves
 * to the slug address (useSlugRedirect).
 */
export default function UnitPrintPage() {
  const { unitId: unitParam = '' } = useParams()
  const unitId = unitIdFromKey(unitParam)
  const [params] = useSearchParams()
  const kind = parseUnitPrintKind(params.get('kind'))
  const found = findUnit(unitId)
  useDocumentTitle(found ? `Unit ${found.unit.number} ${KIND_TITLE[kind].toLowerCase()}` : 'Unit package')
  useLightPaper()
  // only the path changes: ?kind= and ?seed= stay as they were
  const redirect = useSlugRedirect(found ? paths.unitPrint(found.unit.id, kind) : undefined)
  if (redirect) return redirect

  return (
    <PrintFrame notes>
      {found ? (
        <UnitPackage course={found.course} unit={found.unit} kind={kind} seedParam={parseSeed(params.get('seed'))} />
      ) : (
        <main className="mx-auto max-w-2xl px-4 py-16">
          <EmptyState level={1}
            icon={<ClockIcon size={22} />}
            title="We couldn’t find that unit"
            actions={
              <Button to={paths.units()} variant="primary">
                All units
              </Button>
            }
          >
            The link may be old or mistyped. Every unit is listed on the Units page.
          </EmptyState>
        </main>
      )}
    </PrintFrame>
  )
}

function UnitPackage({ course, unit, kind, seedParam }: { course: Course; unit: Unit; kind: UnitPrintKind; seedParam: number | null }) {
  const notes = kind === 'notes' || kind === 'notes-filled'
  const seed = seedParam ?? defaultSetNumber(unit.id)
  const included = useMemo(
    () =>
      unit.lessons
        .filter((l) => l.status === 'ready' && (notes ? (l.notesDoc?.length ?? 0) > 0 : (l.practice?.items.length ?? 0) > 0))
        .map((l) => getLesson(l.id))
        .filter((x): x is LessonLocation => x !== undefined),
    [unit, notes],
  )
  const toolbar = (
    <PrintToolbar
      backTo={paths.unit(course, unit)}
      backLabel={`Back to Unit ${unit.number}`}
      choicesLabel="Package"
      choices={UNIT_PRINT_KINDS.map((k) => ({
        label: KIND_SHORT[k],
        to: unitPrintHref(unit.id, k, k === 'workbook' || k === 'workbook-solutions' ? (seedParam ?? undefined) : undefined),
        current: k === kind,
      }))}
    />
  )

  if (included.length === 0) {
    return (
      <>
        {toolbar}
        <main className="mx-auto max-w-2xl px-4 py-16">
          <EmptyState level={1}
            icon={<ClockIcon size={22} />}
            title={`Nothing to print for Unit ${unit.number} yet`}
            actions={
              <Button to={paths.unit(course, unit)} variant="primary">
                Back to Unit {unit.number}
              </Button>
            }
          >
            Video coming soon. A lesson joins the {notes ? 'notes package' : 'workbook'} once its video is recorded.
          </EmptyState>
        </main>
      </>
    )
  }

  const reprint = typeof window !== 'undefined' ? `${window.location.origin}${unitPrintHref(unit.id, kind, seed)}` : unitPrintHref(unit.id, kind, seed)
  const last = included.length - 1
  const footerText = (
    <p>
      Unit {unit.number}: {unit.title} · {KIND_TITLE[kind]}
      {notes ? '' : ` · set ${seed}`} · {SITE_NAME} · Free calculus practice · <span className="break-all">{reprint}</span>
    </p>
  )
  return (
    <>
      {toolbar}
      <PaperSheet notes className="px-5 py-7 sm:px-12 sm:py-12">
        {/* On paper the cover is a little tighter (smaller gaps and cell padding, the goals at 13 px) so the
            whole contents table fits on page 1: one row too many used to go to page 2 alone, and the break
            before lesson 1 left the rest of that page blank (Units 1 to 3, every package). */}
        <section aria-labelledby="unit-cover-title" className="break-after-page">
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">
            {[course.code, course.title, SITE_NAME].filter(Boolean).join(' · ')}
          </p>
          <h1 id="unit-cover-title" className="mt-2 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
            Unit {unit.number}: {unit.title}
          </h1>
          <p className="mt-1 text-xl font-semibold text-muted">{KIND_TITLE[kind]}</p>
          <MathText block source={unit.summary} className="mt-4 text-base leading-relaxed text-ink print:mt-3" />

          {notes ? null : (
            <p className="mt-5 rounded-md border border-ink px-3.5 py-2.5 text-sm leading-relaxed text-ink print:mt-4 print:py-1.5">
              <strong className="font-bold">Set {seed}.</strong> To reprint the same questions, use this link: <span className="break-all">{reprint}</span>
            </p>
          )}

          <h2 className="mt-8 text-lg font-extrabold text-ink print:mt-5">Contents</h2>
          <table className="mt-2 w-full border-collapse text-left text-sm text-ink">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="w-16 py-1.5 pr-3 font-bold print:py-1">
                  Lesson
                </th>
                <th scope="col" className="w-[30%] py-1.5 pr-3 font-bold print:py-1">
                  Subject
                </th>
                <th scope="col" className="py-1.5 font-bold print:py-1">
                  Learning goals
                </th>
              </tr>
            </thead>
            <tbody>
              {included.map(({ lesson }) => (
                <tr key={lesson.id} className="border-b border-line-strong align-top break-inside-avoid">
                  <td className="py-2 pr-3 font-semibold tabular-nums print:py-1">L{lessonNumber(unit, lesson)}</td>
                  <td className="py-2 pr-3 font-semibold print:py-1">
                    <CaretText text={lesson.title} />
                  </td>
                  <td className="py-2 print:py-1 print:text-[0.8125rem] print:leading-[1.35]">
                    {(lesson.goals ?? []).length > 0 ? (
                      <ul className="space-y-0.5">
                        {(lesson.goals ?? []).map((g) => (
                          <li key={g}>
                            – <PrintText source={g} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <PrintText source={lesson.summary} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {included.length < unit.lessons.length ? (
            <p className="mt-4 text-sm leading-relaxed text-muted">
              {included.length} of {unit.lessons.length} lessons in this unit are included. Only lessons with a recorded video are in the package; the
              others are added when their videos are recorded.
            </p>
          ) : null}
        </section>

        {included.map((loc, i) => {
          // on paper the unit's footer closes the last lesson: its last block (NotesSheet.tsx), or its last
          // question after the sheet's own footer (WorksheetSheet.tsx)
          const paperAfter = i === last ? <footer className={UNIT_FOOTER}>{footerText}</footer> : undefined
          return (
            <Fragment key={loc.lesson.id}>
              <div className="mt-16 break-before-page border-t-2 border-dashed border-line-strong pt-10 print:mt-0 print:border-0 print:pt-0">
                {notes ? (
                  <NotesSheet loc={loc} variant={kind === 'notes' ? 'blank' : 'filled'} level={2} paperAfter={paperAfter} />
                ) : (
                  <WorksheetSheet loc={loc} seed={seed} variant={kind === 'workbook' ? 'questions' : 'solutions'} level={2} paperAfter={paperAfter} />
                )}
              </div>
              {i === last ? (
                // on screen; on paper its copy closes the last lesson, so it never prints on a page of its own:
                // from here Chrome did not break back into the last lesson to keep it with its end
                <footer className={cx(UNIT_FOOTER, 'print:hidden')}>{footerText}</footer>
              ) : null}
            </Fragment>
          )
        })}
      </PaperSheet>
    </>
  )
}
