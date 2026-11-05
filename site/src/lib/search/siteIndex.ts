/** The search index for this site's content, built once on first use. */
import { courses, skills } from '../../content'
import { buildSearchIndex, searchDocs, type SearchDoc, type SearchHit } from './index'

let cache: SearchDoc[] | null = null

export function siteSearchIndex(): SearchDoc[] {
  cache ??= buildSearchIndex(courses, skills)
  return cache
}

export function searchSite(query: string, opts?: { limit?: number }): SearchHit[] {
  return searchDocs(siteSearchIndex(), query, opts)
}
