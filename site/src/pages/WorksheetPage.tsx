import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { buildPracticeSet, createRng, randomSeed } from '../engine/api'
import type { ProblemPart } from '../engine/types'
import { getLesson, lessonPath, type LessonLocation } from '../content/index'
import { SITE_NAME } from '../config'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { Graph } from '../components/graph/Graph'
import { MathText, Tex } from '../components/math/MathText'
import { CorrectValue } from '../components/problem/AnswerValue'
import { partLetter } from '../components/problem/format'
import { LessonUnavailable } from '../components/problem/LessonUnavailable'
import { CategoryName, MarksTag } from '../components/problem/Marks'
import { groupSections, itemMarks, marksLabel, sortBySection, TEST_INSTRUCTIONS } from '../components/problem/ontario'
import { generateEntries, type ProblemEntry } from '../components/problem/problemSet'
import { SolutionSteps } from '../components/problem/SolutionSteps'
import { Button } from '../components/ui/Button'
import { cx } from '../components/ui/cx'
import { ArrowLeftIcon, FileIcon, PrinterIcon, RotateIcon } from '../components/ui/Icon'
import '../components/problem/worksheet.css'

function parseSeed(raw: string | null): number | null {
  if (!raw || !/^\d{1,10}$/.test(raw)) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) ? n : null
}

/** Paper look on screen in both themes; restores the previous theme on leave. */
function useLightPaper() {
  useEffect(() => {
    const root = document.documentElement
    const previous = root.dataset.theme
    root.dataset.theme = 'light'
    return () => {
      if (previous === undefined) delete root.dataset.theme
      else root.dataset.theme = previous
    }
  }, [])
}

/** /worksheet/:lessonId?seed=…&key=1 — printable practice set (no app chrome). */
export default function WorksheetPage() {
  const { lessonId = '' } = useParams()
  const loc = getLesson(lessonId)
  useDocumentTitle(loc ? `Worksheet: ${loc.lesson.title}` : 'Worksheet')
  useLightPaper()

  const ready = loc && loc.lesson.status === 'ready' && loc.lesson.practice?.items.length
  return (
    <div className="tg-worksheet min-h-dvh bg-canvas text-ink">
      {ready ? (
        <Worksheet key={loc.lesson.id} loc={loc} />
      ) : (
        <div className="mx-auto max-w-2xl px-4 py-16">
          <LessonUnavailable loc={loc} what="worksheet" />
        </div>
      )}
    </div>
  )
}

/** The printable sheet for one lesson. Exported for the dev harness. */
export function Worksheet({ loc }: { loc: LessonLocation }) {
  const { lesson, unit, course } = loc
  const [params, setParams] = useSearchParams()
  const [fallbackSeed] = useState(() => randomSeed())
  const seed = parseSeed(params.get('seed')) ?? fallbackSeed
  const showKey = params.get('key') === '1'

  // Put the seed in the URL so this exact sheet can be reprinted later.
  useEffect(() => {
    if (params.get('seed') === String(seed)) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('seed', String(seed))
        return next
      },
      { replace: true },
    )
  }, [params, seed, setParams])

  // Laid out like an Ontario test: sections K/U → Application → Thinking → Communication (easy → hard within each).
  const entries = useMemo(
    () => sortBySection(generateEntries(buildPracticeSet(lesson, { rng: createRng(seed) })).entries, (e) => e.problem),
    [lesson, seed],
  )
  const sections = useMemo(() => groupSections(entries.map((e) => e.problem)), [entries])
  const totalMarks = sections.reduce((n, sec) => n + sec.marks, 0)

  const keyToggleHref = () => {
    const next = new URLSearchParams()
    next.set('seed', String(seed))
    if (!showKey) next.set('key', '1')
    return `?${next.toString()}`
  }

  const reprintUrl = typeof window !== 'undefined' ? `${window.location.origin}/worksheet/${encodeURIComponent(lesson.id)}?seed=${seed}` : ''

  return (
    <>
      {/* screen-only toolbar */}
      <div data-print-hide className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[52rem] flex-wrap items-center gap-2 px-4 py-2.5">
          <Link to={lessonPath(lesson.id)} className="mr-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-muted hover:text-ink">
            <ArrowLeftIcon size={16} />
            <span className="max-sm:sr-only">Back to lesson</span>
          </Link>
          <Button to={keyToggleHref()} replace variant="ghost" size="sm" leading={<FileIcon size={16} />}>
            {showKey ? 'Hide answer key' : 'Include answer key'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leading={<RotateIcon size={16} />}
            onClick={() =>
              setParams((prev) => {
                const next = new URLSearchParams(prev)
                next.set('seed', String(randomSeed()))
                return next
              })
            }
          >
            New questions
          </Button>
          <Button size="sm" onClick={() => window.print()} leading={<PrinterIcon size={16} />}>
            Print
          </Button>
        </div>
      </div>

      <main className="tg-sheet mx-auto my-6 max-w-[52rem] rounded-card border border-line bg-surface px-6 py-8 shadow-card sm:my-10 sm:px-12 sm:py-12">
        <header className="border-b-2 border-ink pb-4">
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-muted">
            {[course.code, course.title].filter(Boolean).join(' · ')} — Unit {unit.number}: {unit.title}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{lesson.title}</h1>
          <p className="mt-0.5 text-base text-muted">
            Practice worksheet · {entries.length} questions · <strong className="font-semibold text-ink">Total: {marksLabel(totalMarks)}</strong>
          </p>
          <p className="mt-2 text-base font-semibold text-ink">{TEST_INSTRUCTIONS}</p>
          <div className="mt-6 grid grid-cols-[auto_1fr] items-end gap-x-3 gap-y-4 text-base sm:grid-cols-[auto_1fr_auto_12rem]">
            <span className="font-semibold text-ink">Name</span>
            <span className="h-6 border-b border-ink" aria-hidden="true" />
            <span className="font-semibold text-ink">Date</span>
            <span className="h-6 border-b border-ink" aria-hidden="true" />
          </div>
        </header>

        {sections.map((sec, k) => (
          <section key={sec.category} aria-labelledby={`ws-section-${sec.category}`} className="mt-9">
            <h2
              id={`ws-section-${sec.category}`}
              className="flex items-baseline justify-between gap-3 border-b border-ink pb-1.5 text-lg font-extrabold text-ink break-after-avoid"
            >
              <span>
                <span className="mr-2 text-muted">Section {String.fromCharCode(65 + k)}</span>
                <CategoryName category={sec.category} />
              </span>
              <MarksTag possible={sec.marks} className="text-base" />
            </h2>
            <ol className="mt-6 space-y-9">
              {sec.indices.map((i) => (
                <WorksheetQuestion key={i} number={i + 1} entry={entries[i] as ProblemEntry} />
              ))}
            </ol>
          </section>
        ))}

        {showKey ? <AnswerKey entries={entries} /> : null}

        <footer className="mt-12 border-t border-line pt-3 text-xs text-muted">
          <p>
            Worksheet #{seed} · {SITE_NAME} — free MCV4U practice · Reprint this exact sheet: <span className="break-all">{reprintUrl}</span>
          </p>
        </footer>
      </main>
    </>
  )
}

function AnswerLine({ part }: { part: ProblemPart }) {
  const a = part.answer
  const line = <span className="inline-block h-7 min-w-40 flex-1 border-b border-ink align-bottom sm:max-w-72" aria-hidden="true" />
  if (a.kind === 'choice') return null
  if (a.kind === 'tuple') {
    const [open, close] = a.style === 'vector' ? ['[', ']'] : ['(', ')']
    return (
      <p className="flex items-end gap-1.5 text-lg text-ink">
        <span className="font-semibold text-muted">Answer:</span>
        <span>{open}</span>
        {a.values.map((_, j) => (
          <Fragment key={j}>
            {j > 0 ? <span>,</span> : null}
            <span className="inline-block h-7 w-16 border-b border-ink" aria-hidden="true" />
          </Fragment>
        ))}
        <span>{close}</span>
      </p>
    )
  }
  const prefix = a.kind === 'expression' || a.kind === 'set' ? a.prefixLatex : undefined
  const unit = a.kind === 'numeric' ? a.unit : undefined
  return (
    <p className="flex items-end gap-2 text-lg text-ink">
      <span className="font-semibold text-muted">Answer:</span>
      {prefix ? <Tex latex={prefix} /> : null}
      {line}
      {unit ? <span className="text-muted">{unit}</span> : null}
    </p>
  )
}

function Choices({ part }: { part: ProblemPart }) {
  if (part.answer.kind !== 'choice') return null
  return (
    <ol className="grid gap-x-8 gap-y-2 text-lg text-ink sm:grid-cols-2">
      {part.answer.choices.map((c, j) => (
        <li key={c.id} className="flex gap-2.5">
          <span className="grid size-6 shrink-0 place-items-center rounded-full border border-ink text-xs font-bold">{String.fromCharCode(65 + j)}</span>
          <MathText source={c.label} />
        </li>
      ))}
    </ol>
  )
}

function WorksheetQuestion({ number, entry }: { number: number; entry: ProblemEntry }) {
  const { problem } = entry
  const multi = problem.parts.length > 1
  const needsWork = problem.parts.some((p) => p.answer.kind !== 'choice')
  return (
    <li className="break-inside-avoid">
      <div className="flex gap-3">
        <span className="w-7 shrink-0 text-lg font-bold tabular-nums text-ink">{number}.</span>
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex items-start gap-3">
            {problem.stem ? <MathText block source={problem.stem} className="min-w-0 flex-1 text-lg leading-relaxed text-ink" /> : <span className="flex-1" />}
            <MarksTag possible={itemMarks(problem)} className="mt-0.5 shrink-0 text-lg" />
          </div>
          {problem.figure ? (
            <figure className="w-full max-w-xs">
              <Graph spec={problem.figure} />
            </figure>
          ) : null}
          {problem.parts.map((part, j) => (
            <div key={part.id} className="space-y-3">
              {part.prompt || multi ? (
                <div className="flex gap-2 text-lg leading-relaxed text-ink">
                  {multi ? <span className="shrink-0 font-semibold">{partLetter(j)}</span> : null}
                  {part.prompt ? <MathText block source={part.prompt} className="min-w-0 flex-1" /> : null}
                </div>
              ) : null}
              <Choices part={part} />
              <div className={cx(multi && 'pl-7')}>
                <AnswerLine part={part} />
              </div>
            </div>
          ))}
          {needsWork ? (
            <div className="h-28 rounded-lg border border-dashed border-line-strong" aria-hidden="true" />
          ) : null}
        </div>
      </div>
    </li>
  )
}

function AnswerKey({ entries }: { entries: ProblemEntry[] }) {
  return (
    <section aria-labelledby="answer-key-heading" className="mt-14 break-before-page border-t-2 border-ink pt-6 print:mt-0 print:border-t-0 print:pt-0">
      <h2 id="answer-key-heading" className="text-2xl font-extrabold text-ink">
        Answer key
      </h2>
      <ol className="mt-6 space-y-7">
        {entries.map(({ problem }, i) => (
          <li key={i} className="break-inside-avoid">
            <div className="flex gap-3">
              <span className="w-7 shrink-0 text-base font-bold tabular-nums text-ink">{i + 1}.</span>
              <div className="min-w-0 flex-1 space-y-3">
                {problem.parts.map((part, j) => (
                  <div key={part.id} className="space-y-2.5">
                    <p className="flex flex-wrap items-baseline gap-2 text-lg text-ink">
                      {problem.parts.length > 1 ? <span className="font-semibold">{partLetter(j)}</span> : null}
                      <span className="text-sm font-semibold uppercase tracking-wide text-muted">Answer</span>
                      <CorrectValue part={part} />
                    </p>
                    <SolutionSteps steps={part.steps} className="text-[0.95rem]" />
                  </div>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
