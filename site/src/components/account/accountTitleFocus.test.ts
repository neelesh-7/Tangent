/**
 * Signing up, in or out on /account swaps the whole page, and focus moves to the new page's title
 * (AccountPage.tsx). With motion on, that focus was lost to the page body (simulations, Dec 6:
 * document.activeElement was BODY for seconds after a sign-out): the new title's reveal hides it
 * until after the next paint, and the browser ignores focus() on a hidden element. So the view a
 * swap brings in shows its title at once, without the reveal; the title still rises into place as
 * the page loads. The tests run without a DOM: the reveal's hiding is played with the real startGsap
 * against a title that, like the browser, takes focus only while it is not hidden, and the page's
 * wiring is checked by its source.
 */
import { describe, expect, it, vi } from 'vitest'
import { startGsap, type GsapKit } from '../../lib/motion'
import presetsSource from '../../lib/motion/presets.ts?raw'
import accountPageSource from '../../pages/AccountPage.tsx?raw'
import pageHeaderSource from '../ui/PageHeader.tsx?raw'

/** The page body and a title that takes focus only while it is not hidden. */
function page() {
  const body = { name: 'body' } as unknown as Element
  const doc: { activeElement: Element | null } = { activeElement: body }
  const title = {
    style: { visibility: '' },
    isConnected: true,
    focus: vi.fn(() => {
      if (title.style.visibility !== 'hidden') doc.activeElement = title as unknown as Element
    }),
  }
  const el = title as unknown as HTMLElement
  return { doc, body, title, el }
}

/** Just enough of gsap for startGsap: a context that runs the setup. */
const kit = { gsap: { context: () => ({ add: (fn: () => unknown) => fn(), revert: () => {} }) } } as unknown as GsapKit

describe('a revealed title that has just mounted', () => {
  it('is hidden until after the next paint, so focusing it then leaves focus on the page body', () => {
    // the options useReveal passes (lib/motion/presets.ts), GSAP already loaded
    expect(presetsSource).toMatch(/hideWhileLoading: \(scope\) => pick\(scope, selector\),[\s\S]*?afterPaint: true,/)
    const { doc, body, title, el } = page()
    const waiting: (() => void)[] = []
    const afterPaint = (fn: () => void) => {
      waiting.push(fn)
      return () => {}
    }
    const stop = startGsap(el, () => {}, { hideWhileLoading: () => [el], afterPaint: true }, { getKit: () => kit, afterPaint })
    // AccountPage's effect runs here, after the layout effects of the view it swapped in
    el.focus()
    expect(title.style.visibility).toBe('hidden')
    expect(doc.activeElement).toBe(body)
    // a title that is not hidden takes it
    waiting.splice(0).forEach((fn) => fn())
    el.focus()
    expect(doc.activeElement).toBe(el)
    stop()
  })

  it('is never hidden when PageHeader is told not to reveal it (useReveal gets no element)', () => {
    expect(pageHeaderSource).toContain('<Heading ref={reveal ? titleRef : undefined} id={titleId}')
  })
})

describe('the account page', () => {
  it('moves focus to the new title when signed in or out changes, in the effect itself', () => {
    expect(accountPageSource).toMatch(
      /useEffect\(\(\) => \{\s+if \(lastSignedIn\.current === signedIn\) return\s+lastSignedIn\.current = signedIn\s+focusableTitle\(PAGE_TITLE_ID\)\?\.focus\(\)\s+\}, \[signedIn\]\)/,
    )
  })

  it('reveals its title as the page loads, and not once a sign-up, sign-in or sign-out has swapped the view', () => {
    // true at first, false for good from the first change (set during render, so the new view mounts with it)
    expect(accountPageSource).toContain('const [revealTitle, setRevealTitle] = useState(true)')
    expect(accountPageSource).toMatch(/if \(signedIn !== shownSignedIn\) \{\s+setShownSignedIn\(signedIn\)\s+setRevealTitle\(false\)\s+\}/)
    expect(accountPageSource).toMatch(/<SignedIn acct=\{acct\} revealTitle=\{revealTitle\}/)
    expect(accountPageSource).toContain('<SignedOut revealTitle={revealTitle} />')
    // both views' titles: the id the focus goes to, and the reveal only while revealTitle is true
    const headers = [...accountPageSource.matchAll(/<PageHeader\b[\s\S]*?\/>/g)].map((m) => m[0]).filter((h) => h.includes('titleId'))
    expect(headers).toHaveLength(2)
    for (const h of headers) {
      expect(h).toContain('titleId={PAGE_TITLE_ID}')
      expect(h).toContain('reveal={revealTitle}')
    }
  })
})
