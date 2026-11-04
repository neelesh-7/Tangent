import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Announces the new page title to screen readers after client-side
 * navigation (SPAs don't trigger the browser's own page-load announcement).
 * Waits briefly so lazy-loaded pages have time to set their title.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation()
  const [message, setMessage] = useState('')
  const previous = useRef(pathname)

  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    const id = window.setTimeout(() => setMessage(document.title), 450)
    return () => window.clearTimeout(id)
  }, [pathname])

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </div>
  )
}
