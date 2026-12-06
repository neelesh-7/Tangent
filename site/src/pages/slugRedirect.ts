/**
 * Old links that carry an internal id (with the course code in it, such as an old shared link to a
 * lesson's practice) still open their page, but the address bar must show only slugs: no course
 * code in any web address (docs/HANDOFF.md, non-negotiable 4). Simulations on Dec 5 found the old id
 * left in the address on every page that accepts one.
 *
 * A page that accepts an old id calls useSlugRedirect with its own address from `paths` and renders
 * what it returns in place of itself: on an old link that is a <Navigate replace> to the slug
 * address, with the query (old ids in the named parameters turned into slugs too) and the hash
 * kept; on a slug address it is null. LegacyQuizRedirect in App.tsx sends the removed quiz pages on
 * the same way.
 */
import { createElement, type ReactElement } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { courseIdFromKey, courseKey, getSkill, lessonIdFromKey, lessonKey, skillKey, unitIdFromKey, unitKey } from '../content'

/** What a key in an address names. */
export type KeyKind = 'lesson' | 'unit' | 'course' | 'skill'

/** The slug for a key of this kind: an old id becomes its slug; a slug, or a key nothing has, stays as it is. */
export function slugFor(kind: KeyKind, key: string): string {
  switch (kind) {
    case 'lesson':
      return lessonKey(lessonIdFromKey(key))
    case 'unit':
      return unitKey(unitIdFromKey(key))
    case 'course':
      return courseKey(courseIdFromKey(key))
    case 'skill':
      return getSkill(key) ? skillKey(key) : key
  }
}

export interface Address {
  pathname: string
  search: string
  hash: string
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** The path without a trailing slash (the router matches both). */
const trimmed = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/**
 * The address to move to, or null when `at` already uses slugs. `slugHref` is the page's own
 * address from `paths` (only its path counts: the current query and hash are kept), or undefined
 * when the page found nothing to show (an unknown key never moves). `queryKeys` names the query
 * parameters that hold a key, and what kind; each of their values becomes its slug, in place.
 */
export function slugAddress(at: Address, slugHref: string | undefined, queryKeys: Readonly<Record<string, KeyKind>> = {}): string | null {
  let pathname = at.pathname
  if (slugHref !== undefined) {
    const slugPath = slugHref.split(/[?#]/)[0]
    if (decode(trimmed(at.pathname)) !== decode(trimmed(slugPath))) pathname = slugPath
  }

  let search = at.search
  const query = new URLSearchParams(at.search)
  const next = new URLSearchParams()
  let moved = false
  for (const [name, value] of query) {
    const slug = Object.hasOwn(queryKeys, name) ? slugFor(queryKeys[name], value) : value
    if (slug !== value) moved = true
    next.append(name, slug)
  }
  if (moved) search = `?${next.toString()}`

  if (pathname === at.pathname && search === at.search) return null
  return `${pathname}${search}${at.hash}`
}

/**
 * On an old id link, a <Navigate replace> to the page's slug address (see slugAddress); null on
 * a slug address. Call it with every other hook of the page, then render it in place of the page.
 */
export function useSlugRedirect(slugHref: string | undefined, queryKeys?: Readonly<Record<string, KeyKind>>): ReactElement | null {
  const location = useLocation()
  const to = slugAddress(location, slugHref, queryKeys)
  return to === null ? null : createElement(Navigate, { to, replace: true, state: location.state as unknown })
}
