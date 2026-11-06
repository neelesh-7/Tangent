import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { paths } from '../components/course/courseHelpers'
import { Container } from '../components/layout/Container'
import { SearchResultBody } from '../components/layout/SearchResults'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { SearchIcon, XIcon } from '../components/ui/Icon'
import { SEARCH_GROUPS, groupHits } from '../lib/search'
import { searchSite } from '../lib/search/siteIndex'

const SUGGESTIONS = ['power rule', 'first principles', 'tangent', 'quotient rule', 'chain rule']

/** /search?q= — full results, grouped. The query lives in the URL so searches can be shared. */
export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const urlQuery = params.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmed = query.trim()
  useDocumentTitle(trimmed ? `Search: ${trimmed}` : 'Search')

  // Back/forward or a link changes ?q= → follow it. URL updates we made while
  // typing arrive late (one per keystroke), so those are ignored.
  const [pushed, setPushed] = useState<readonly string[]>([])
  const [seenUrl, setSeenUrl] = useState(urlQuery)
  if (seenUrl !== urlQuery) {
    setSeenUrl(urlQuery)
    if (!pushed.includes(urlQuery)) setQuery(urlQuery)
  }

  useEffect(() => {
    // arriving here means the student wants to type (phones: the header magnifier)
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  const update = (q: string) => {
    setQuery(q)
    const next = q.trim()
    setPushed((p) => [...p.slice(-50), next])
    setParams(next ? { q: next } : {}, { replace: true, preventScrollReset: true })
  }

  const hits = useMemo(() => searchSite(trimmed), [trimmed])
  const groups = useMemo(() => {
    const g = groupHits(hits)
    return SEARCH_GROUPS.map((x) => ({ ...x, hits: g[x.id] })).filter((x) => x.hits.length > 0)
  }, [hits])

  return (
    <Container size="narrow" className="pb-6 pt-6 sm:pt-10">
      <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">Search</h1>
      <form
        role="search"
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (hits[0]) navigate(hits[0].doc.href)
        }}
      >
        <label htmlFor="search-page-input" className="sr-only">
          Search lessons, video moments and skills
        </label>
        <div className="flex items-center gap-2 rounded-card border border-field bg-surface px-3 shadow-card focus-within:border-brand-500 focus-within:outline-2 focus-within:outline-brand-500/30">
          <SearchIcon size={20} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            id="search-page-input"
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => update(e.target.value)}
            placeholder="Lessons, video moments, skills"
            autoComplete="off"
            spellCheck={false}
            className="h-13 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                update('')
                inputRef.current?.focus()
              }}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
            >
              <XIcon size={18} />
            </button>
          ) : null}
        </div>
      </form>

      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-muted">
        {trimmed ? (hits.length ? `${hits.length} ${hits.length === 1 ? 'result' : 'results'} for “${trimmed}”` : '') : ''}
      </p>

      {!trimmed ? (
        <section aria-labelledby="try-heading" className="mt-4">
          <h2 id="try-heading" className="font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
            Try
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <Link
                  to={paths.search(s)}
                  replace
                  onClick={() => setPushed([])}
                  className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:border-brand-400 hover:bg-brand-50 hover:text-brand-ink"
                >
                  {s}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-muted">
            Search covers every lesson title, summary and set of notes, the chapters inside each video and every practice skill. Lessons that aren’t
            recorded yet show up as “Coming soon”.
          </p>
        </section>
      ) : hits.length === 0 ? (
        <div className="mt-4 rounded-card border border-dashed border-line-strong bg-surface-2/40 px-5 py-6 text-sm text-muted">
          <p>
            No matches for “<span className="font-semibold text-ink">{trimmed}</span>”. Try{' '}
            {['power rule', 'tangent', 'chain rule'].map((s, i, a) => (
              <span key={s}>
                <Link to={paths.search(s)} replace onClick={() => setPushed([])} className="font-semibold text-brand-ink underline-offset-2 hover:underline">
                  “{s}”
                </Link>
                {i < a.length - 2 ? ', ' : i === a.length - 2 ? ' or ' : '.'}
              </span>
            ))}
          </p>
        </div>
      ) : (
        <div className="mt-2 space-y-8">
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`}>
              <h2 id={`group-${g.id}`} className="flex items-baseline gap-2 font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">
                {g.label}
                <span className="font-semibold tabular-nums">{g.hits.length}</span>
              </h2>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
                {g.hits.map((hit) => (
                  <li key={hit.doc.id}>
                    <Link to={hit.doc.href} className="flex px-4 py-3.5 transition-colors hover:bg-surface-2/70 focus-visible:-outline-offset-2">
                      <SearchResultBody hit={hit} query={trimmed} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Container>
  )
}
