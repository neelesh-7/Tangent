/**
 * The header, tab bar and page container, rendered to static markup (no DOM): the header's nav
 * keeps full link names while it can fold to initials, the white pill starts a new visitor on the
 * first unit, phones keep the tab bar, and every page shares the header's side padding.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import indexCss from '../../index.css?raw'
import { DEFAULT_COURSE_SLUG, FEATURES } from '../../config'
import { getCourse } from '../../content'
import { AccountMenu } from '../account/AccountMenu'
import { paths } from '../course/courseHelpers'
import { Logo, LogoMark } from '../ui/Logo'
import { Container } from './Container'
import { MobileTabBar } from './MobileTabBar'
import { foldLabel, HEADER_NAV, TAB_NAV } from './navItems'
import { SiteHeader } from './SiteHeader'

function render(component: ComponentType, path: string): string {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(component)))
}

const strip = (markup: string) => markup.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '')

// chrome.css is handed over empty by vitest (vite.config.ts), so it is read from disk; src is
// type-checked with vite/client's types only, so fs loads untyped (as in siteFooter.test.ts)
const fsModule = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsModule)) as { readFileSync(path: URL, encoding: 'utf8'): string }
const chromeCss = fs.readFileSync(new URL('./chrome.css', import.meta.url), 'utf8')

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** `top` at `alpha` painted over `under`, channel by channel (as the browser blends). */
function over(top: string, alpha: number, under: string): string {
  return `#${[1, 3, 5]
    .map((i) => {
      const t = parseInt(top.slice(i, i + 2), 16)
      const u = parseInt(under.slice(i, i + 2), 16)
      return Math.round(alpha * t + (1 - alpha) * u).toString(16).padStart(2, '0')
    })
    .join('')}`
}
/** The `--color-*: #hex` values declared inside the first block of index.css that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = indexCss.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = indexCss.slice(start, indexCss.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const GREY = block('@theme {')
const THEMES: [string, Record<string, string>][] = [
  ['grey', GREY],
  ['graphite', { ...GREY, ...block(":root[data-theme='dark'] {") }],
  ['graphite (device setting)', { ...GREY, ...block(":root:not([data-theme='light']) {") }],
]

describe('foldLabel', () => {
  it('keeps the letter that starts a word and folds the rest, losing nothing', () => {
    expect(foldLabel('Units', 'U')).toEqual(['', 'U', 'nits'])
    expect(foldLabel('My progress', 'P')).toEqual(['My ', 'p', 'rogress'])
    expect(foldLabel('Review', 'r')).toEqual(['', 'R', 'eview'])
    // no word starts with it: the label's own first letter
    expect(foldLabel('Review', 'x')).toEqual(['', 'R', 'eview'])
  })

  it('gives every nav item an initial from its own label', () => {
    for (const item of [...HEADER_NAV, ...TAB_NAV]) {
      const parts = foldLabel(item.label, item.initial)
      expect(parts.join(''), item.label).toBe(item.label)
      expect(parts[1].toUpperCase(), item.label).toBe(item.initial)
    }
  })
})

describe('site header', () => {
  const html = render(SiteHeader, '/units')

  it('links Units, My progress and Review, each named in full, and marks the current page', () => {
    const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ attrs: m[1], inner: m[2] }))
    for (const item of HEADER_NAV) {
      const link = links.find((l) => l.attrs.includes(`href="${item.to}"`) && l.attrs.includes('tg-nav-link'))
      expect(link, item.label).toBeDefined()
      // the name: the whole label in one piece (the folding letters are hidden from screen readers,
      // which would read their separate boxes as "My p rogress")
      expect(/<span class="sr-only">([^<]*)<\/span>/.exec(link!.inner)?.[1], item.label).toBe(item.label)
      const visible = /<span aria-hidden="true" class="tg-nav-text">([\s\S]*)<\/span>$/.exec(link!.inner)?.[1] ?? ''
      expect(strip(visible), item.label).toBe(item.label)
      expect(link!.attrs.includes('aria-current="page"'), item.label).toBe(item.to === '/units')
    }
  })

  it('sends a new visitor to the first unit with "Start learning"', () => {
    const course = getCourse(DEFAULT_COURSE_SLUG)!
    const first = paths.unit(course, course.units[0])
    const cta = /<a ([^>]*class="tg-cta[^"]*"[^>]*)>([\s\S]*?)<\/a>/.exec(html)
    expect(cta?.[1]).toContain(`href="${first}"`)
    expect(/<span class="sr-only">([^<]*)<\/span>/.exec(cta?.[2] ?? '')?.[1]).toBe('Start learning')
  })

  it('has the logo link home and no search or theme switch', () => {
    expect(html).toMatch(/<a [^>]*aria-label="Tangent home"[^>]*href="\/"|<a [^>]*href="\/"[^>]*aria-label="Tangent home"/)
    expect(html).not.toMatch(/<input|type="search"|role="search"/)
    expect(strip(html)).not.toMatch(/Search|Dark|Light|Theme/)
  })

  it('never squeezes the nav or the pill: the account chip gives way instead', () => {
    // their folding letters clip (overflow: hidden), so a nav or pill that shrank beside a long
    // username would cut its own labels ("Uni", "Revie", "Start learn") on a tablet
    expect(/<nav aria-label="Main" class="([^"]*)"/.exec(html)?.[1]?.split(' ')).toContain('shrink-0')
    expect(/<a [^>]*class="(tg-cta[^"]*)"/.exec(html)?.[1]?.split(' ')).toContain('shrink-0')
  })

  it('folds only with a mouse or trackpad: a touch tablet has no hover to open it again', () => {
    const folding = [...chromeCss.matchAll(/@media ([^{]*)\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)].filter((m) => m[2].includes('[data-folded]'))
    expect(folding.length).toBeGreaterThan(0)
    for (const [, query] of folding) {
      expect(query).toContain('(min-width: 768px)')
      expect(query).toContain('(hover: hover)')
      expect(query).toContain('(pointer: fine)')
    }
    // and no folding rule outside such a query
    const outside = folding.reduce((rest, m) => rest.replace(m[0], ''), chromeCss)
    expect(outside).not.toContain('[data-folded]')
  })

  it('folds the account control with the nav: "Save progress" to its cloud, its name kept whole', () => {
    // the header's own markup when accounts are on; the menu itself otherwise, so this never passes empty
    const markup = FEATURES.accounts ? html : render(AccountMenu, '/units')
    const button = /<button ([^>]*class="tg-account [^"]*"[^>]*)>([\s\S]*?)<\/button>/.exec(markup)
    expect(button, 'the "Save progress" button').toBeTruthy()
    const [, attrs, inner] = button!
    // the name comes from the label, which stays in the button while it is folded
    expect(attrs).not.toContain('aria-label')
    expect(strip(inner)).toBe('Save progress')
    // the cloud stays; the whole label is one folding box (no split letters to misread)
    expect(inner).toMatch(/^<svg [^>]*aria-hidden="true"/)
    const fold = /<span class="tg-fold"><span>([\s\S]*?)<\/span><\/span>$/.exec(inner)?.[1] ?? ''
    expect(strip(fold)).toBe('Save progress')
    // 20 px cloud, so the folded button's padding below makes a 44 px circle
    expect(inner).toMatch(/^<svg [^>]*width="20"/)
  })

  it('folds every item, the account control included, in the same mouse-only query', () => {
    const folding = [...chromeCss.matchAll(/@media ([^{]*)\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)].find((m) => m[2].includes('[data-folded]'))?.[2] ?? ''
    const rule = (selector: string) => new RegExp(`\\.tg-header\\[data-folded\\] \\.tg-header-group:not\\(:hover, :focus-within\\) ${selector.replace(/\./g, '\\.')} \\{([^}]*)\\}`).exec(folding)?.[1] ?? ''
    expect(rule('.tg-fold')).toContain('grid-template-columns: 0fr;')
    // signed out: the 20 px cloud in a 44 px circle
    expect(rule('.tg-account')).toContain('padding-inline: calc((2.75rem - 20px) / 2);')
    expect(rule('.tg-account')).toContain('gap: 0;')
    // signed in: the 32 px initial (size-8) in a 44 px ring with a 1 px border
    expect(rule('.tg-account-chip')).toContain('padding-inline: calc((2.75rem - 2px - 2rem) / 2);')
    expect(rule('.tg-account-chip')).toContain('gap: 0;')
    // and it eases like the nav and the pill
    expect(/\.tg-nav-link,\s*\.tg-cta,\s*\.tg-account \{\s*transition:[^}]*padding 0\.3s[^}]*gap 0\.3s/.test(chromeCss)).toBe(true)
  })

  it('stays off the printout and out of the ring, holds its place with a spacer, and starts unfolded', () => {
    expect(html).toMatch(/^<div data-print-hide="true" aria-hidden="true" class="h-\(--app-header-h\)[^"]*"><\/div><header [^>]*data-print-hide="true"/)
    expect(html).toMatch(/<header [^>]*data-stage-ignore="true"[^>]*class="tg-header fixed/)
    expect(html).not.toContain('data-folded')
    expect(html).not.toContain('data-scrolled')
  })
})

describe('mobile tab bar', () => {
  it('keeps Home, Units, Review and Progress, marking the current page without colour alone', () => {
    const html = render(MobileTabBar, '/review')
    const labels = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => strip(m[1]))
    expect(labels).toEqual(['Home', 'Units', 'Review', 'Progress'])
    const current = /<a [^>]*aria-current="page"[^>]*>([\s\S]*?)<\/a>/.exec(html)
    expect(strip(current?.[1] ?? '')).toBe('Review')
    // a white pill behind the current icon
    expect(current?.[1]).toContain('bg-brand-600 text-on-brand')
    expect(html).toMatch(/^<nav [^>]*data-print-hide="true"/)
    // 64 px tall (63 px of targets and a 1 px border) plus the safe area, as --app-tabbar-h says (index.css)
    expect(html).toContain('pb-safe')
    expect(html).toContain('border-t')
    expect(html).toContain('h-[calc(4rem-1px)]')
  })

  it('keeps every label at 4.5:1 even with the white footer scrolled under the bar', () => {
    const html = render(MobileTabBar, '/review')
    const barClass = /^<nav [^>]*class="([^"]*)"/.exec(html)?.[1] ?? ''
    const bg = barClass.split(' ').map((c) => /^bg-canvas(?:\/(\d+))?$/.exec(c)).find(Boolean)
    expect(bg, 'the bar is painted with the canvas colour').toBeTruthy()
    const alpha = bg![1] ? Number(bg![1]) / 100 : 1
    // the label is the link's last span; its text colour token (text-ink, text-muted)
    const labels = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => {
      const label = /<span class="([^"]*)">([^<]*)<\/span>$/.exec(m[1])
      return { name: label?.[2] ?? '', token: /(?:^| )text-([a-z-]+)(?: |$)/.exec(label?.[1] ?? '')?.[1] ?? '' }
    })
    expect(labels.map((l) => l.name)).toEqual(['Home', 'Units', 'Review', 'Progress'])
    for (const [theme, colours] of THEMES) {
      // the worst case under the bar: the footer's pure white
      const bar = over(colours.canvas, alpha, '#ffffff')
      for (const { name, token } of labels) {
        expect(colours[token], `${name}: text-${token}`).toMatch(/^#[0-9a-f]{6}$/)
        expect(contrast(colours[token], bar), `${theme}, ${name} (text-${token}) on ${bar}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

describe('Container', () => {
  it('pads every size with the fluid --pad and keeps the three sizes apart', () => {
    const classOf = (size?: 'narrow' | 'default' | 'wide') =>
      /class="([^"]*)"/.exec(renderToStaticMarkup(createElement(Container, { size, className: 'py-4' })))?.[1] ?? ''
    const sizes = [classOf('narrow'), classOf('default'), classOf('wide'), classOf()]
    for (const c of sizes) {
      expect(c).toContain('px-pad')
      expect(c).toContain('py-4')
      expect(c).not.toMatch(/\bpx-\d/)
    }
    expect(new Set(sizes.slice(0, 3)).size).toBe(3)
    expect(sizes[3]).toBe(sizes[1])
    // the wide grid is centred; the smaller sizes keep its left edge (the header's), not centred
    expect(sizes[2]).toContain('mx-auto')
    for (const c of [sizes[0], sizes[1]]) {
      expect(c).not.toContain('mx-auto')
      expect(c).toContain('mr-auto')
      expect(c).toMatch(/ml-\[max\(0px,calc\(\(100%_-_110rem\)_\/_2_-_var\(--pad\)\)\)\]/)
    }
    // the cap is on the content: padding is added on top
    expect(sizes[0]).toContain('max-w-[calc(48rem+2*var(--pad))]')
    expect(sizes[2]).toContain('max-w-[calc(110rem+2*var(--pad))]')
  })
})

describe('Logo', () => {
  it('keeps its old props and adds a dark tone for white surfaces', () => {
    const light = renderToStaticMarkup(createElement(Logo, { size: 30 }))
    const dark = renderToStaticMarkup(createElement(Logo, { size: 28, tone: 'dark' }))
    const markOnly = renderToStaticMarkup(createElement(Logo, { showWordmark: false }))
    expect(strip(light)).toBe('Tangent')
    expect(strip(markOnly)).toBe('')
    // light: a white tile with the curve in the page colour (no white curve on the white tile)
    expect(light).toContain('fill-white')
    expect(light).toContain('stroke-canvas')
    expect(light).not.toMatch(/d="M5 24.5Q13 2 27 22.5"[^>]*stroke-white/)
    // dark: a dark tile with a white curve and dark words
    expect(dark).toContain('fill-neutral-900')
    expect(dark).toContain('stroke-white')
    expect(dark).toContain('text-neutral-900')
    expect(renderToStaticMarkup(createElement(LogoMark, { size: 32 }))).toMatch(/^<svg [^>]*aria-hidden="true"/)
  })
})
