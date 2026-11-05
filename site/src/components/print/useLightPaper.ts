import { useEffect } from 'react'

/**
 * Printables always look like paper: the light theme is forced while the page
 * is open (also on screen, so what you see is what prints), and the previous
 * theme comes back when you leave.
 */
export function useLightPaper(): void {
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
