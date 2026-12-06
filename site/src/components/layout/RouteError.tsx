import { useEffect, useRef, useState } from 'react'
import { useRouteError } from 'react-router-dom'
import { statsRouteError } from '../../lib/stats'
import { paths } from '../course/courseHelpers'
import { Button } from '../ui/Button'
import { ArrowRightIcon, HomeIcon, RotateIcon } from '../ui/Icon'
import { PageHeader } from '../ui/PageHeader'
import { Container } from './Container'
import { checkConnection, isPageLoadError, retryFailedRoutes } from './lazyRoute'
import { useDocumentTitle } from './useDocumentTitle'

/**
 * Shown instead of a page that crashed while rendering (React Router's
 * errorElement). Plain words, no stack trace; the learner's progress is safe
 * in the browser, so the way out is a reload, the home page or the units.
 * A page title in the new look (docs/REDESIGN.md section 6), with no motion
 * and no ring: nothing here loads more code than the page already has.
 *
 * A page whose code didn't arrive (offline, or a chunk a deploy removed: see
 * lazyRoute.ts) is not a crash, so it says so: the page couldn't load, check
 * the connection and try again. Try again reloads once the server answers and,
 * after a short spinner, says when there is still no connection (a reload
 * offline would only show the browser's own offline page). A link to the same
 * page later loads it afresh once the server answers (lazyRoute.ts).
 */
export function RouteError() {
  const error = useRouteError()
  const loadFailed = isPageLoadError(error)
  useDocumentTitle(loadFailed ? 'Page couldn’t load' : 'Something went wrong')
  useEffect(() => {
    // still visible to whoever is debugging, never to the learner
    console.error(error)
    // anonymous counts: which kind of page crashed (never the error itself); a page that didn't
    // load (offline, mostly) is no crash, so it isn't counted as one
    if (!loadFailed) statsRouteError()
    // the next visit to a page whose code didn't arrive loads it afresh
    retryFailedRoutes()
  }, [error, loadFailed])
  return loadFailed ? <LoadFailed /> : <Crashed />
}

/** The ways out under both messages: home and the units. */
function WaysOut() {
  return (
    <>
      <Button to="/" size="lg" variant="secondary" leading={<HomeIcon size={18} />}>
        Back to home
      </Button>
      <Button to={paths.units()} size="lg" variant="ghost" trailing={<ArrowRightIcon size={18} />}>
        All units
      </Button>
    </>
  )
}

function Crashed() {
  return (
    <Container size="wide" className="pb-[calc(3rem+4vw)]">
      <PageHeader
        title="Something went wrong on this page."
        reveal={false}
        description="Your progress is still saved on this device. Reloading usually fixes it; if it keeps happening, the home page will get you going again."
        actions={
          <>
            <Button size="lg" onClick={() => window.location.reload()} leading={<RotateIcon size={18} />}>
              Reload the page
            </Button>
            <WaysOut />
          </>
        }
      />
    </Container>
  )
}

/** The page's code didn't arrive: say so, and try again once the connection is back. */
function LoadFailed() {
  const [checking, setChecking] = useState(false)
  const [stillOffline, setStillOffline] = useState(false)
  // the status line's height (px) while Try again checks after it has shown, 0 otherwise
  const [heldHeight, setHeldHeight] = useState(0)
  const tryRef = useRef<HTMLButtonElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)

  // The button is disabled while it checks, so the browser drops its focus to the page: once the
  // check ends with no connection, a keyboard user is back on Try again (not at the top of the page).
  useEffect(() => {
    if (stillOffline && (document.activeElement === null || document.activeElement === document.body)) tryRef.current?.focus()
  }, [stillOffline])

  const tryAgain = async () => {
    // on a second press the line empties while it checks (so a screen reader hears it again when it
    // comes back) but keeps its space, so the footer below doesn't jump up and back (simulations, Dec 6);
    // the exact height: the line's is fractional, and a whole-pixel read would still move the footer a little
    setHeldHeight(statusRef.current?.getBoundingClientRect().height ?? 0)
    setChecking(true)
    setStillOffline(false)
    // stays busy a moment even when the browser knows at once that it is offline, so the spinner
    // shows and, on a second press, the line goes and comes back
    if (await checkConnection()) {
      // a fresh load: whatever failed (the page, its styles, a part inside it) is fetched again
      window.location.reload()
      return
    }
    setChecking(false)
    setStillOffline(true)
    setHeldHeight(0)
  }

  return (
    <Container size="wide" className="pb-[calc(3rem+4vw)]">
      <PageHeader
        title="This page couldn’t load."
        reveal={false}
        description="Check your connection, then try again. Your progress is still saved on this device."
        actions={
          <>
            <Button ref={tryRef} size="lg" onClick={() => void tryAgain()} loading={checking} leading={<RotateIcon size={18} />}>
              Try again
            </Button>
            <WaysOut />
          </>
        }
      />
      {/* always in the page, so a screen reader hears the line when it appears */}
      <p ref={statusRef} role="status" className="max-w-[62ch] text-body text-muted" style={heldHeight > 0 ? { minHeight: heldHeight } : undefined}>
        {stillOffline ? 'Still no connection. Try again once you’re back online.' : null}
      </p>
    </Container>
  )
}
