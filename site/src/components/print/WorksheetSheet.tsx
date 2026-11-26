/**
 * A lesson's printable worksheet, laid out like an Ontario test (sections
 * K/U → Application → Thinking → Communication, marks in brackets), or its
 * solutions: a compact "Answers" box first (final answers only), then every
 * question again with its full worked solution in the video's method and the
 * video time where it is taught.
 *
 * The questions come from the lesson's practice set with a fixed seed, so the
 * worksheet and its solutions always match; the seed is printed in the footer
 * so the exact sheet can be reprinted.
 */
import { Fragment, useMemo, type ReactNode } from 'react'
import { answerToLatex, buildPracticeSet, createRng } from '../../engine/api'
import type { Problem, ProblemPart } from '../../engine/types'
import { videoMoment, type LessonLocation } from '../../content'
import { SITE_NAME } from '../../config'
import { lessonNumber } from '../course/courseHelpers'
import { Graph } from '../graph/Graph'
import { MathText, Tex } from '../math/MathText'
import { CorrectValue } from '../problem/AnswerValue'
import { partLetter } from '../problem/format'
import { CategoryName, MarksTag } from '../problem/Marks'
import { groupSections, itemMarks, marksLabel, sortBySection, TEST_INSTRUCTIONS } from '../problem/ontario'
import { generateEntries, type ProblemEntry } from '../problem/problemSet'
import { SolutionSteps } from '../problem/SolutionSteps'
import { cx } from '../ui/cx'
import { formatClock } from '../ui/format'
import { worksheetHref } from './printPaths'

export type WorksheetVariant = 'questions' | 'solutions'

/** The worksheet's problems for a seed, in test order (by section, easy → hard within each). */
function worksheetEntries(loc: LessonLocation, seed: number): ProblemEntry[] {
  return sortBySection(generateEntries(buildPracticeSet(loc.lesson, { rng: createRng(seed) })).entries, (e) => e.problem)
}

function reprintUrl(lessonId: string, seed: number, solutions: boolean): string {
  const path = worksheetHref(lessonId, { seed, solutions })
  return typeof window !== 'undefined' ? `${window.location.origin}${path}` : path
}

export function WorksheetSheet({
  loc,
  seed,
  variant,
  level = 1,
  footer = true,
}: {
  loc: LessonLocation
  seed: number
  variant: WorksheetVariant
  /** 1 on its own page, 2 inside a unit workbook */
  level?: 1 | 2
  footer?: boolean
}) {
  const { lesson, unit, course } = loc
  const entries = useMemo(() => worksheetEntries(loc, seed), [loc, seed])
  const sections = useMemo(() => groupSections(entries.map((e) => e.problem)), [entries])
  const totalMarks = sections.reduce((n, sec) => n + sec.marks, 0)
  const Title = level === 1 ? 'h1' : 'h2'
  const Sub = level === 1 ? 'h2' : 'h3'
  const solutions = variant === 'solutions'
  const idBase = `ws-${lesson.id.replace(/[^a-z0-9-]/gi, '-')}-${variant}`

  return (
    <article aria-labelledby={`${idBase}-title`}>
      <header className="border-b-2 border-ink pb-4">
        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-muted">
          {[course.code, course.title].filter(Boolean).join(' · ')} · Unit {unit.number}: {unit.title}
        </p>
        <Title id={`${idBase}-title`} className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
          L{lessonNumber(unit, lesson)} {lesson.title}
        </Title>
        <p className="mt-0.5 text-base text-muted">
          {solutions ? 'Worksheet solutions' : 'Practice worksheet'} · {entries.length} questions ·{' '}
          <strong className="font-semibold text-ink">Total: {marksLabel(totalMarks)}</strong> · Set {seed}
        </p>
        {solutions ? null : (
          <>
            <p className="mt-2 text-base font-semibold text-ink">{TEST_INSTRUCTIONS}</p>
            <div className="mt-6 grid grid-cols-[auto_1fr] items-end gap-x-3 gap-y-4 text-base sm:grid-cols-[auto_1fr_auto_12rem]">
              <span className="font-semibold text-ink">Name</span>
              <span className="h-6 border-b border-ink" aria-hidden="true" />
              <span className="font-semibold text-ink">Date</span>
              <span className="h-6 border-b border-ink" aria-hidden="true" />
            </div>
          </>
        )}
      </header>

      {solutions ? (
        <>
          <AnswersBox entries={entries} headingId={`${idBase}-answers`} Heading={Sub} />
          <section aria-labelledby={`${idBase}-full`} className="mt-10">
            <Sub id={`${idBase}-full`} className="border-b border-ink pb-1.5 text-lg font-extrabold text-ink break-after-avoid">
              Full solutions
            </Sub>
            <ol className="mt-6 space-y-9">
              {entries.map((e, i) => (
                <SolvedQuestion key={i} number={i + 1} problem={e.problem} />
              ))}
            </ol>
          </section>
        </>
      ) : (
        sections.map((sec, k) => (
          <section key={sec.category} aria-labelledby={`${idBase}-section-${sec.category}`} className="mt-9">
            <Sub
              id={`${idBase}-section-${sec.category}`}
              className="flex items-baseline justify-between gap-3 border-b border-ink pb-1.5 text-lg font-extrabold text-ink break-after-avoid"
            >
              <span>
                <span className="mr-2 text-muted">Section {String.fromCharCode(65 + k)}</span>
                <CategoryName category={sec.category} />
              </span>
              <MarksTag possible={sec.marks} className="text-base" />
            </Sub>
            <ol className="mt-6 space-y-9">
              {sec.indices.map((i) => (
                <WorksheetQuestion key={i} number={i + 1} problem={(entries[i] as ProblemEntry).problem} />
              ))}
            </ol>
          </section>
        ))
      )}

      {footer ? (
        <footer className="mt-12 border-t border-line pt-3 text-xs text-muted">
          <p>
            {solutions ? `Solutions for worksheet set ${seed}` : `Worksheet set ${seed}`} · {SITE_NAME} · Free calculus practice · Reprint this exact
            {solutions ? ' page' : ' sheet'}: <span className="break-all">{reprintUrl(lesson.id, seed, solutions)}</span>
          </p>
        </footer>
      ) : null}
    </article>
  )
}

function AnswerLine({ part }: { part: ProblemPart }) {
  const a = part.answer
  // narrower minimum on a phone screen so "Answer: h′(x) = ____" fits 375 px; paper (and sm+) keeps the long line.
  // Below 640 px the row may wrap, so a long prefix on a 320 px phone puts the line under it instead of
  // pushing the page sideways; paper is wider than that, so it prints on one row as before.
  const line = <span className="inline-block h-7 min-w-24 flex-1 border-b border-ink align-bottom sm:min-w-40 sm:max-w-72" aria-hidden="true" />
  if (a.kind === 'choice') return null
  if (a.kind === 'tuple') {
    const [open, close] = a.style === 'vector' ? ['[', ']'] : ['(', ')']
    return (
      <p className="flex flex-wrap items-end gap-1.5 text-lg text-ink sm:flex-nowrap">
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
    <p className="flex flex-wrap items-end gap-2 text-lg text-ink sm:flex-nowrap">
      <span className="font-semibold text-muted">Answer:</span>
      {prefix ? <Tex latex={prefix} /> : null}
      {line}
      {unit ? <span className="text-muted">{unit}</span> : null}
    </p>
  )
}

function Choices({ part, mark = false }: { part: ProblemPart; mark?: boolean }) {
  if (part.answer.kind !== 'choice') return null
  return (
    <ol className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-2 text-lg text-ink sm:grid-cols-2">
      {part.answer.choices.map((c, j) => (
        <li key={c.id} className="flex gap-2.5">
          <span
            className={cx(
              'grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold',
              mark && c.correct ? 'tg-accent border-2 border-current' : 'border-ink',
            )}
          >
            {String.fromCharCode(65 + j)}
          </span>
          <span className="tg-math-scroll flex-1">
            <MathText source={c.label} />
          </span>
        </li>
      ))}
    </ol>
  )
}

/** The question itself: stem, marks, figure and each part's prompt. */
function QuestionBody({ problem, children }: { problem: Problem; children: (part: ProblemPart, j: number) => ReactNode }) {
  const multi = problem.parts.length > 1
  return (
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
          {children(part, j)}
        </div>
      ))}
    </div>
  )
}

function WorksheetQuestion({ number, problem }: { number: number; problem: Problem }) {
  const multi = problem.parts.length > 1
  const needsWork = problem.parts.some((p) => p.answer.kind !== 'choice')
  return (
    <li className="break-inside-avoid">
      <div className="flex gap-3">
        <span className="w-7 shrink-0 text-lg font-bold tabular-nums text-ink">{number}.</span>
        <div className="min-w-0 flex-1 space-y-4">
          <QuestionBody problem={problem}>
            {(part) => (
              <>
                <Choices part={part} />
                <div className={cx(multi && 'pl-7')}>
                  <AnswerLine part={part} />
                </div>
              </>
            )}
          </QuestionBody>
          {needsWork ? <div className="h-28 rounded-lg border border-dashed border-line-strong" aria-hidden="true" /> : null}
        </div>
      </div>
    </li>
  )
}

/** "B" for a choice part, otherwise the answer's LaTeX. */
function finalAnswer(part: ProblemPart) {
  if (part.answer.kind === 'choice') {
    const i = part.answer.choices.findIndex((c) => c.correct)
    const c = part.answer.choices[i]
    return c ? (
      <>
        <strong className="font-bold">{String.fromCharCode(65 + i)}</strong> <MathText source={c.label} />
      </>
    ) : null
  }
  let latex = ''
  try {
    latex = answerToLatex(part)
  } catch {
    latex = ''
  }
  return latex ? <Tex latex={latex} /> : <span className="italic text-muted">see the solution</span>
}

/** Jensen-style box of final answers only, for a quick self-check. */
function AnswersBox({ entries, headingId, Heading }: { entries: ProblemEntry[]; headingId: string; Heading: 'h2' | 'h3' }) {
  return (
    <section aria-labelledby={headingId} className="mt-8 rounded-md border-2 border-ink px-4 py-3 break-inside-avoid">
      <Heading id={headingId} className="text-base font-extrabold uppercase tracking-[0.06em] text-ink">
        Answers
      </Heading>
      <ol className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-2 text-[1.02rem] text-ink sm:grid-cols-2 print:grid-cols-2">
        {entries.map(({ problem }, i) => (
          <li key={i} className="flex gap-2 break-inside-avoid">
            <span className="w-7 shrink-0 font-bold tabular-nums">{i + 1}.</span>
            <span className="tg-accent min-w-0 flex-1 space-y-1">
              {problem.parts.map((part, j) => (
                <span key={part.id} className="tg-math-scroll">
                  {problem.parts.length > 1 ? <span className="mr-1.5 font-semibold text-ink">{partLetter(j)}</span> : null}
                  {finalAnswer(part)}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function SolvedQuestion({ number, problem }: { number: number; problem: Problem }) {
  const video = problem.video
  // the time in the video that plays now (a replaced video has its own); null when the moment isn't in it
  const videoT = video && Number.isFinite(video.t) ? videoMoment(video.lessonId, video.t) : null
  return (
    <li className="break-inside-avoid">
      <div className="flex gap-3">
        <span className="w-7 shrink-0 text-lg font-bold tabular-nums text-ink">{number}.</span>
        <div className="min-w-0 flex-1 space-y-4">
          <QuestionBody problem={problem}>
            {(part) => (
              <div className="space-y-2.5 border-l-2 border-line-strong pl-3">
                <Choices part={part} mark />
                <p className="flex flex-wrap items-baseline gap-2 text-lg text-ink">
                  <span className="text-sm font-semibold uppercase tracking-wide text-muted">Answer</span>
                  <span className="tg-accent tg-math-scroll flex-1">
                    <CorrectValue part={part} />
                  </span>
                </p>
                <SolutionSteps steps={part.steps} className="text-[0.95rem]" />
              </div>
            )}
          </QuestionBody>
          {video && videoT !== null ? (
            <p className="text-sm font-semibold text-muted">
              Video: {formatClock(videoT)}
              {video.label ? ` · ${video.label}` : ''}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  )
}
