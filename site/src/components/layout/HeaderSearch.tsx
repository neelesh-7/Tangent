import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SEARCH_GROUPS, groupHits, type SearchHit } from '../../lib/search'
import { searchSite } from '../../lib/search/siteIndex'
import { paths } from '../course/courseHelpers'
import { cx } from '../ui/cx'
import { ArrowRightIcon, SearchIcon, XIcon } from '../ui/Icon'
import { useMediaQuery } from '../ui/useMediaQuery'
import { SearchResultBody } from './SearchResults'

/** Results shown per group in the dropdown; "Show all" opens /search. */
const PER_GROUP = 5

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/** True when a key press belongs to whatever the user is typing in. */
function typingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || Boolean(t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], math-field'))
}

/**
 * Header search. Desktop (md+): a field that opens an instant-results
 * dropdown (combobox + listbox, arrow keys, Enter opens the highlighted or
 * first result). Phones: a magnifier that opens the full /search page.
 * "/" and Ctrl/⌘ K open it from anywhere except while typing.
 */
export function HeaderSearch() {
  const desktop = useMediaQuery('(min-width: 768px)', true)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const onSearchPage = pathname === '/search'

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey
      const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey
      if (!combo && !slash) return
      if (slash && typingTarget(e.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      e.preventDefault()
      if (onSearchPage) {
        document.getElementById('search-page-input')?.focus()
        return
      }
      if (desktop) setOpen(true)
      else navigate(paths.search())
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [desktop, navigate, onSearchPage])

  // close on navigation
  const [seenPath, setSeenPath] = useState(pathname)
  if (seenPath !== pathname) {
    setSeenPath(pathname)
    if (open) setOpen(false)
  }

  if (!desktop) {
    if (onSearchPage) return null
    return (
      <Link
        to={paths.search()}
        aria-label="Search"
        className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink max-[389px]:w-10"
      >
        <SearchIcon size={20} />
      </Link>
    )
  }

  if (onSearchPage) return null

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-keyshortcuts="/ Control+K Meta+K"
        className={cx(
          'flex h-10 w-44 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm text-muted shadow-card transition-colors hover:border-line-strong hover:text-ink lg:w-64',
          open && 'invisible',
        )}
      >
        <SearchIcon size={17} />
        <span className="min-w-0 flex-1 truncate text-left">Search</span>
        <kbd className="hidden rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-sans text-[0.7rem] font-semibold text-muted lg:inline">
          {isMac() ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
      {open ? (
        <SearchDropdown
          onClose={(restoreFocus) => {
            setOpen(false)
            if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus())
          }}
        />
      ) : null}
    </div>
  )
}

function SearchDropdown({ onClose }: { onClose: (restoreFocus: boolean) => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const optionId = (i: number) => `${listId}-opt-${i}`

  const all = useMemo(() => searchSite(query), [query])
  const groups = useMemo(() => {
    const g = groupHits(all)
    const shown = SEARCH_GROUPS.map((x) => ({ ...x, hits: g[x.id].slice(0, PER_GROUP) })).filter((x) => x.hits.length > 0)
    // index of each group's first option in the flat list (for aria-activedescendant)
    return shown.map((x, i) => ({ ...x, start: shown.slice(0, i).reduce((n, y) => n + y.hits.length, 0) }))
  }, [all])
  const flat: SearchHit[] = useMemo(() => groups.flatMap((g) => g.hits), [groups])
  const activeIndex = Math.min(active, Math.max(0, flat.length - 1))

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // outside click closes
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [onClose])

  // keep the active option in view
  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' })
  })

  const go = (hit: SearchHit | undefined) => {
    if (hit) navigate(hit.doc.href)
    else if (query.trim()) navigate(paths.search(query.trim()))
    else return
    onClose(false)
  }

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(flat.length ? (activeIndex + 1) % flat.length : 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(flat.length ? (activeIndex - 1 + flat.length) % flat.length : 0)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(flat[activeIndex])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (query) setQuery('')
      else onClose(true)
    } else if (e.key === 'Tab') {
      onClose(false)
    }
  }

  const trimmed = query.trim()

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-[-0.25rem] z-50 w-[min(34rem,calc(100vw-2rem))] animate-pop-in overflow-hidden rounded-card border border-line bg-surface shadow-pop"
    >
      <div className="flex items-center gap-2 border-b border-line px-3">
        <SearchIcon size={18} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search lessons, video moments and skills"
          aria-expanded={flat.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={flat.length ? optionId(activeIndex) : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          placeholder="Search lessons, video moments, skills"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent text-[0.95rem] text-ink outline-none placeholder:text-faint"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          >
            <XIcon size={16} />
          </button>
        ) : (
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[0.7rem] font-semibold text-muted">Esc</kbd>
        )}
      </div>

      <div id={listId} role="listbox" aria-label="Search results" className="max-h-[min(28rem,70vh)] overflow-y-auto overscroll-contain p-1.5">
        {!trimmed ? (
          <p className="px-3 py-4 text-sm text-muted">Type a topic, a lesson or an example, like “power rule”, “tangent” or “example 2”.</p>
        ) : flat.length === 0 ? (
          <p role="status" className="px-3 py-4 text-sm text-muted">
            No matches for “{trimmed}”. Try “power rule”, “tangent” or “chain rule”.
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.id} role="group" aria-labelledby={`${listId}-${g.id}`} className="py-1">
              <p id={`${listId}-${g.id}`} role="presentation" className="px-3 pb-1 pt-1.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted">
                {g.label}
              </p>
              {g.hits.map((hit, k) => {
                const i = g.start + k
                const selected = i === activeIndex
                return (
                  <Link
                    key={hit.doc.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    to={hit.doc.href}
                    onMouseMove={() => setActive(i)}
                    onClick={() => onClose(false)}
                    className={cx('flex rounded-xl px-2.5 py-2 transition-colors', selected ? 'bg-brand-50' : 'hover:bg-surface-2')}
                  >
                    <SearchResultBody hit={hit} query={trimmed} compact />
                  </Link>
                )
              })}
            </div>
          ))
        )}
      </div>

      {trimmed && all.length > 0 ? (
        <Link
          to={paths.search(trimmed)}
          onClick={() => onClose(false)}
          className="flex min-h-11 items-center justify-between gap-2 border-t border-line bg-surface-2/60 px-4 text-sm font-semibold text-brand-ink hover:bg-surface-2"
        >
          Show all {all.length} {all.length === 1 ? 'result' : 'results'}
          <ArrowRightIcon size={16} />
        </Link>
      ) : null}
    </div>
  )
}
