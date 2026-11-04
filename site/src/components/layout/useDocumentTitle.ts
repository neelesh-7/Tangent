import { useEffect } from 'react'
import { DEFAULT_TITLE, SITE_NAME } from '../../config'

/** Formats a page title: "Power Rule · Tangent". */
export function formatTitle(title?: string | null): string {
  return title ? `${title} · ${SITE_NAME}` : DEFAULT_TITLE
}

/** Sets document.title for the current page. Pass nothing for the site default. */
export function useDocumentTitle(title?: string | null): void {
  useEffect(() => {
    document.title = formatTitle(title)
  }, [title])
}
