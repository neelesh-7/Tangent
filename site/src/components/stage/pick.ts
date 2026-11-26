/**
 * Where the pointer may pick a card on the ring: only where the ring shows through the page.
 * Not over text, a link, a control or anything else focusable, not over a panel with its own
 * background (the header, cards, the footer), and not inside `[data-stage-ignore]`.
 */
import { cssAlpha } from './stageMath'

const BLOCKING = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'details',
  'video',
  'audio',
  'iframe',
  'svg',
  'img',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="dialog"]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
  '[data-stage-ignore]',
  '[data-stage-overlay]',
].join(',')

function hasOwnText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim() !== '') return true
  }
  return false
}

function paintsBackground(el: Element): boolean {
  const style = getComputedStyle(el)
  if (cssAlpha(style.backgroundColor) >= 0.35) return true
  if (style.backgroundImage && style.backgroundImage !== 'none') return true
  const backdrop = style.getPropertyValue('backdrop-filter') || style.getPropertyValue('-webkit-backdrop-filter')
  return !!backdrop && backdrop !== 'none'
}

export interface PickTest {
  /** true when the ring under this event target may be picked */
  allows(target: EventTarget | null): boolean
  /** forget what was learned (the page or the theme changed) */
  clear(): void
}

export function createPickTest(): PickTest {
  let cache = new WeakMap<Element, { ok: boolean; at: number }>()
  return {
    allows(target) {
      if (!(target instanceof Element)) return true
      const now = performance.now()
      const hit = cache.get(target)
      if (hit && now - hit.at < 1500) return hit.ok
      let ok = !target.closest(BLOCKING) && !hasOwnText(target)
      if (ok) {
        for (let el: Element | null = target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
          if (el.hasAttribute('data-stage-layer')) break
          if (paintsBackground(el)) {
            ok = false
            break
          }
        }
      }
      cache.set(target, { ok, at: now })
      return ok
    },
    clear() {
      cache = new WeakMap()
    },
  }
}
