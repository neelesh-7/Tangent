/**
 * The dashboard shell's rules (shell.ts), its sidebar (AdminSidebar.tsx), its header and the gates'
 * frame (AdminShell.tsx), rendered to static markup (the tests run without a DOM): the sidebar's
 * items in order, the current one, the Jobs count (a white pill, only while the sidebar is open),
 * the names and tooltips of the collapsed rail, the Hide control's turning chevrons; the header's
 * one h1, the bell, the theme switch and the account button; where the shell draws the host's
 * session-ended card; the frame's <main>.
 */
import { createElement, type ComponentProps, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AdminGateFrame, AdminHeader, AdminShell, AdminTitle, type AdminHeaderProps } from './AdminShell'
import { AdminSidebar, type AdminSidebarProps } from './AdminSidebar'
import { normalizeJob, parseRoute, type Route } from './jobs'
import {
  NAV_ITEMS,
  attentionLabel,
  countText,
  documentTitle,
  jobAttention,
  navLabel,
  pageKey,
  parseSidebarPref,
  routeSection,
  sectionHeading,
  sidebarCollapsed,
  siteLinkClick,
  themeSwitch,
  type LinkClick,
} from './shell'
import { SessionEndedCard } from './SignIn'
import signInSource from './SignIn.tsx?raw'
import shellSource from './AdminShell.tsx?raw'
import css from '../index.css?raw'
import type { Job } from './types'

const job = (id: string, status: string): Job => {
  const j = normalizeJob({ id, status })
  if (!j) throw new Error('bad job')
  return j
}

describe('sections', () => {
  it('puts a job under Jobs and every analytics tab under Analytics', () => {
    expect(routeSection({ view: 'home' })).toBe('home')
    expect(routeSection({ view: 'jobs' })).toBe('jobs')
    expect(routeSection({ view: 'job', id: 'abc' })).toBe('jobs')
    expect(routeSection({ view: 'new' })).toBe('new')
    expect(routeSection({ view: 'replace', lessonId: 'x.y' })).toBe('replace')
    for (const tab of ['overview', 'lessons', 'lesson', 'tests', 'accounts', 'site']) {
      expect(routeSection({ view: 'analytics', tab, query: '' })).toBe('analytics')
    }
  })

  it('titles the header and the tab', () => {
    expect(sectionHeading({ view: 'home' })).toEqual({ title: 'Dashboard', subtitle: 'This week on the site' })
    expect(sectionHeading({ view: 'jobs' })).toEqual({ title: 'Jobs', subtitle: 'Uploads and lessons waiting for review' })
    expect(sectionHeading({ view: 'new' })).toEqual({ title: 'New lesson', subtitle: 'Upload a recording to make a lesson' })
    expect(sectionHeading({ view: 'replace', lessonId: null })).toEqual({ title: 'Replace a video', subtitle: 'Swap the video of a live lesson' })
    expect(sectionHeading({ view: 'analytics', tab: 'tests', query: '' })).toEqual({ title: 'Analytics', subtitle: 'Anonymous counts for the whole site' })
    // a job's page says which job itself
    expect(sectionHeading({ view: 'job', id: 'abc' })).toEqual({ title: 'Jobs', subtitle: null })

    expect(documentTitle({ view: 'home' })).toBe('Admin dashboard')
    expect(documentTitle({ view: 'jobs' })).toBe('Jobs · Admin dashboard')
    expect(documentTitle({ view: 'job', id: 'abc' })).toBe('Jobs · Admin dashboard')
    expect(documentTitle({ view: 'analytics', tab: 'lesson', id: 'x', query: '' })).toBe('Analytics · Admin dashboard')
  })

  it('links every section to its route', () => {
    expect(NAV_ITEMS.map((i) => [i.label, i.section, routeSection(parseRoute(i.href))])).toEqual([
      ['Dashboard', 'home', 'home'],
      ['Jobs', 'jobs', 'jobs'],
      ['New lesson', 'new', 'new'],
      ['Replace a video', 'replace', 'replace'],
      ['Analytics', 'analytics', 'analytics'],
    ])
  })

  it('knows a new page from a filter change', () => {
    const analytics = (tab: string, query: string, id?: string): Route => ({ view: 'analytics', tab, query, ...(id === undefined ? {} : { id }) })
    // the filters stay on the page
    expect(pageKey(analytics('lessons', 'range=7d'))).toBe(pageKey(analytics('lessons', 'from=2026-11-01&to=2026-11-17')))
    expect(pageKey(analytics('lessons', ''))).toBe('#/analytics/lessons')
    // another tab, lesson, job or section is another page
    const pages = [
      pageKey(analytics('lessons', 'range=7d')),
      pageKey(analytics('tests', 'range=7d')),
      pageKey(analytics('lesson', 'range=7d', 'power-rule')),
      pageKey(analytics('lesson', 'range=7d', 'chain-rule')),
      pageKey({ view: 'home' }),
      pageKey({ view: 'jobs' }),
      pageKey({ view: 'job', id: 'a' }),
      pageKey({ view: 'job', id: 'b' }),
      pageKey({ view: 'new' }),
      pageKey({ view: 'replace', lessonId: null }),
      pageKey({ view: 'replace', lessonId: 'x.y' }),
    ]
    expect(new Set(pages).size).toBe(pages.length)
  })

  it('keeps the wording plain: no em dashes', () => {
    const routes: Route[] = [{ view: 'home' }, { view: 'jobs' }, { view: 'new' }, { view: 'replace', lessonId: null }, { view: 'analytics', tab: 'overview', query: '' }]
    const text = [...routes.flatMap((r) => Object.values(sectionHeading(r))), ...NAV_ITEMS.map((i) => i.label), navLabel('Jobs', 3), attentionLabel(2)]
    const emDash = String.fromCharCode(0x2014)
    for (const t of text) if (t) expect(t).not.toContain(emDash)
  })
})

describe('the sidebar state', () => {
  it('always starts as the icon rail at phone width, open only while opened', () => {
    for (const stored of [null, 'collapsed', 'expanded', 'junk']) {
      expect(sidebarCollapsed(false, stored, false)).toBe(true)
      expect(sidebarCollapsed(false, stored, true)).toBe(false)
    }
  })

  it('follows the stored choice from md up, expanded by default', () => {
    expect(sidebarCollapsed(true, null, false)).toBe(false)
    expect(sidebarCollapsed(true, 'expanded', false)).toBe(false)
    expect(sidebarCollapsed(true, 'collapsed', false)).toBe(true)
    expect(sidebarCollapsed(true, 'junk', false)).toBe(false)
    // a phone's open overlay has no say there
    expect(sidebarCollapsed(true, 'collapsed', true)).toBe(true)
    expect(parseSidebarPref(null)).toBe('expanded')
    expect(parseSidebarPref('collapsed')).toBe('collapsed')
  })
})

describe('counts and labels', () => {
  it('counts the jobs that need a person', () => {
    const jobs = [job('a', 'ready_for_review'), job('b', 'failed'), job('c', 'ready_for_review'), job('d', 'processing'), job('e', 'published'), job('f', 'something_new')]
    expect(jobAttention(jobs)).toEqual({ waiting: 2, failed: 1, attention: 3 })
    expect(jobAttention([])).toEqual({ waiting: 0, failed: 0, attention: 0 })
  })

  it('names the counts', () => {
    expect(countText(7)).toBe('7')
    expect(countText(99)).toBe('99')
    expect(countText(100)).toBe('99+')
    expect(navLabel('Jobs', 0)).toBe('Jobs')
    expect(navLabel('Jobs', 2)).toBe('Jobs, 2 waiting for review')
    expect(attentionLabel(1)).toBe('1 job needs attention')
    expect(attentionLabel(2)).toBe('2 jobs need attention')
  })

  it('switches the theme on screen to the other one', () => {
    expect(themeSwitch('light')).toEqual({ next: 'dark', label: 'Switch to dark theme' })
    expect(themeSwitch('dark')).toEqual({ next: 'light', label: 'Switch to light theme' })
  })
})

describe('View site', () => {
  const click = (patch: Partial<Omit<LinkClick, 'preventDefault'>> = {}) => ({
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...patch,
    preventDefault: vi.fn(),
  })

  it('moves within the site on a plain click when the host can, so the page stays loaded', () => {
    const navigate = vi.fn()
    const after = vi.fn()
    const e = click()
    siteLinkClick('/', navigate, after)(e)
    expect(e.preventDefault).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith('/')
    expect(after).toHaveBeenCalledOnce()
  })

  it('leaves a click for a new tab or window, and a host without a router, to the browser', () => {
    const navigate = vi.fn()
    for (const patch of [{ button: 1 }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }]) {
      const after = vi.fn()
      const e = click(patch)
      siteLinkClick('/', navigate, after)(e)
      expect(e.preventDefault).not.toHaveBeenCalled()
      expect(after).toHaveBeenCalledOnce()
    }
    expect(navigate).not.toHaveBeenCalled()
    const e = click()
    siteLinkClick('/', undefined)(e)
    expect(e.preventDefault).not.toHaveBeenCalled()
  })
})

describe('the sidebar', () => {
  const noop = () => {}
  const render = (props: Partial<AdminSidebarProps>) =>
    renderToStaticMarkup(
      createElement(AdminSidebar, {
        id: 'admin-sidebar',
        route: { view: 'home' },
        username: 'admin-user',
        siteHref: '/',
        waiting: 0,
        collapsed: false,
        overlay: false,
        onToggle: noop,
        ...props,
      }),
    )

  const attr = (tag: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1]
  /** Every link: its href, aria-current, aria-label and visible text. */
  const links = (html: string) =>
    [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map(([, attrs, inner]) => ({
      href: attr(attrs, 'href'),
      current: attr(attrs, 'aria-current'),
      name: attr(attrs, 'aria-label'),
      text: inner.replace(/<[^>]+>/g, '').trim(),
    }))
  const toggle = (html: string) => /<button [^>]*>/.exec(html)?.[0] ?? ''

  it('lists the sections, then View site, with labels and the admin', () => {
    const html = render({})
    expect(links(html).map((l) => [l.text, l.href])).toEqual([
      ['Dashboard', '#/'],
      ['Jobs', '#/jobs'],
      ['New lesson', '#/new'],
      ['Replace a video', '#/replace'],
      ['Analytics', '#/analytics'],
      ['View site', '/'],
    ])
    expect(html).toContain('<nav aria-label="Admin"')
    expect(html).toContain('Tangent admin')
    expect(html).toContain('admin-user')
    // expanded, nothing has a tooltip
    expect(html).not.toContain('role="tooltip"')
  })

  it('marks the current section, a job as Jobs and every analytics tab as Analytics', () => {
    const current = (route: Route) => links(render({ route })).filter((l) => l.current === 'page').map((l) => l.text)
    expect(current({ view: 'home' })).toEqual(['Dashboard'])
    expect(current({ view: 'jobs' })).toEqual(['Jobs'])
    expect(current({ view: 'job', id: 'abc' })).toEqual(['Jobs'])
    expect(current({ view: 'new' })).toEqual(['New lesson'])
    expect(current({ view: 'replace', lessonId: 'x.y' })).toEqual(['Replace a video'])
    expect(current({ view: 'analytics', tab: 'accounts', query: 'from=2026-11-01' })).toEqual(['Analytics'])
    expect(current({ view: 'analytics', tab: 'lesson', id: 'x', query: '' })).toEqual(['Analytics'])
  })

  it('shows the jobs waiting for review on Jobs, in a white pill', () => {
    const html = render({ waiting: 3 })
    const jobs = links(html).find((l) => l.href === '#/jobs')
    expect(jobs).toEqual({ href: '#/jobs', current: undefined, name: 'Jobs, 3 waiting for review', text: 'Jobs3' })
    const pill = /<span aria-hidden="true" class="([^"]*)">3<\/span>/.exec(html)?.[1].split(' ') ?? []
    // the redesign's pill: white with the page colour on it, never a grey or near-black fill
    expect(pill).toEqual(expect.arrayContaining(['rounded-full', 'bg-brand-600', 'text-on-brand']))
    expect(pill.some((c) => /^bg-(?:accent|surface|brand-50)/.test(c))).toBe(false)
    expect(links(render({ waiting: 0 })).find((l) => l.href === '#/jobs')?.name).toBeUndefined()
  })

  it('collapsed, names every icon and shows the label as a tooltip', () => {
    const html = render({ collapsed: true, waiting: 2, route: { view: 'job', id: 'abc' } })
    const all = links(html)
    expect(all.map((l) => l.name)).toEqual(['Dashboard', 'Jobs, 2 waiting for review', 'New lesson', 'Replace a video', 'Analytics', 'View site'])
    // icons only: no labels and no count (the count is in Jobs' name and tooltip)
    expect(all.map((l) => l.text)).toEqual(['', '', '', '', '', ''])
    expect(html).not.toMatch(/<span aria-hidden="true" class="[^"]*\brounded-full\b[^"]*">2<\/span>/)
    expect(all.find((l) => l.current === 'page')?.href).toBe('#/jobs')
    const tooltips = [...html.matchAll(/role="tooltip"[^>]*>(.*?)<\/span>/g)].map((m) => m[1])
    expect(tooltips).toEqual(['Dashboard', 'Jobs, 2 waiting for review', 'New lesson', 'Replace a video', 'Analytics', 'View site', 'Show the sidebar'])
    expect(html).not.toContain('Tangent admin')
  })

  it('has a Hide button at the bottom that controls the sidebar, Show when collapsed', () => {
    const open = toggle(render({}))
    expect(attr(open, 'aria-expanded')).toBe('true')
    expect(attr(open, 'aria-controls')).toBe('admin-sidebar')
    expect(attr(open, 'aria-label')).toBe('Hide the sidebar')
    expect(render({})).toMatch(/<button [^>]*>.*Hide<\/span><\/button>/)

    const shut = toggle(render({ collapsed: true }))
    expect(attr(shut, 'aria-expanded')).toBe('false')
    expect(attr(shut, 'aria-controls')).toBe('admin-sidebar')
    expect(attr(shut, 'aria-label')).toBe('Show the sidebar')
    expect(render({})).toContain('id="admin-sidebar"')
  })

  it('draws Hide as a double chevron that turns: pointing left while open, right while collapsed', () => {
    /** The toggle's icon: its classes and its drawing. */
    const chevrons = (html: string) => {
      const svg = /<button [^>]*>(<svg [^>]*>.*?<\/svg>)/.exec(html)?.[1] ?? ''
      return { classes: (attr(svg, 'class') ?? '').split(' '), path: /<path d="([^"]*)"/.exec(svg)?.[1] }
    }
    const open = chevrons(render({}))
    const shut = chevrons(render({ collapsed: true }))
    // two chevrons, the same drawing in both states, only turned
    expect(open.path).toBe('m5.5 6 6 6-6 6M12.5 6l6 6-6 6')
    expect(shut.path).toBe(open.path)
    expect(open.classes).toContain('rotate-180')
    expect(shut.classes).not.toContain('rotate-180')
    // the turn is animated, except when the reader asks for less motion
    for (const { classes } of [open, shut]) expect(classes).toEqual(expect.arrayContaining(['transition-transform', 'motion-reduce:transition-none']))
  })

  it('has no View site on a host that is not the site', () => {
    for (const collapsed of [false, true]) {
      const html = render({ siteHref: null, collapsed })
      expect(links(html).map((l) => l.href)).toEqual(NAV_ITEMS.map((i) => i.href))
      expect(html).not.toContain('View site')
      // nor the gap row above it
      expect(html).not.toContain('<li aria-hidden="true" class="h-6')
    }
    // on the site's own host the gap row is there, between the sections and View site
    const site = render({})
    expect(site.indexOf('<li aria-hidden="true" class="h-6')).toBeGreaterThan(site.indexOf('href="#/analytics"'))
    expect(site.indexOf('<li aria-hidden="true" class="h-6')).toBeLessThan(site.indexOf('View site'))
  })

  it('marks the current section by shape as well as tint: a left bar and, expanded, an arrow', () => {
    const anchors = (html: string) => [...html.matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map(([, attrs, inner]) => ({ attrs, inner }))
    for (const collapsed of [false, true]) {
      for (const { attrs, inner } of anchors(render({ route: { view: 'new' }, collapsed }))) {
        const classes = (attr(attrs, 'class') ?? '').split(' ')
        // every row keeps the 4 px bar's room, so labels line up; only the current one fills it
        expect(classes).toContain('border-l-4')
        const current = attr(attrs, 'aria-current') === 'page'
        expect(classes.includes('border-l-brand-600'), attrs).toBe(current)
        // the arrow (an svg with only a path) shows on the expanded current row only
        expect(inner.includes('M4 12h16M14 6l6 6-6 6'), attrs).toBe(current && !collapsed)
      }
    }
  })

  it('collapsed, centres each icon on the rail, under the logo: 4 px on the right balance the bar', () => {
    const html = render({ route: { view: 'new' }, collapsed: true })
    const rows = [...[...html.matchAll(/<a ([^>]*)>/g)].map(([, attrs]) => attrs), toggle(html)]
    expect(rows.length).toBeGreaterThan(4)
    for (const attrs of rows) {
      const classes = (attr(attrs, 'class') ?? '').split(' ')
      expect(classes, attrs).toEqual(expect.arrayContaining(['border-l-4', 'justify-center', 'pr-1']))
      expect(classes.some((c) => /^(?:pl|px)-/.test(c)), attrs).toBe(false)
    }
  })
})

describe('the section title', () => {
  const render = (route: Route) => renderToStaticMarkup(createElement(AdminTitle, { route }))

  it('is the page’s only h1, at the site’s page-title size: the section’s title, with its subtitle', () => {
    const html = render({ view: 'jobs' })
    expect([...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])).toEqual(['Jobs'])
    expect(html).toMatch(/<h1 class="[^"]*\btext-large\b/)
    expect(html).toMatch(/<p [^>]*>Uploads and lessons waiting for review<\/p>/)
    // a job's page: the title only, the page says which job
    const job = render({ view: 'job', id: 'abc' })
    expect([...job.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])).toEqual(['Jobs'])
    expect(job).not.toContain('<p ')
  })

  it('sits at the top of <main>, and the whole dashboard has no other h1', () => {
    const noop = () => {}
    const html = renderToStaticMarkup(createElement(AdminShell, { route: { view: 'new' }, username: 'admin-user', onSignOut: noop, onAuthLost: noop, siteHref: '/' }))
    expect([...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => m[1])).toEqual(['New lesson'])
    const main = html.indexOf('<main id="main"')
    expect(main).toBeGreaterThan(html.indexOf('</header>'))
    expect(html.indexOf('<h1')).toBeGreaterThan(main)
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('</main>'))
  })
})

describe('the header', () => {
  const render = (props: Partial<AdminHeaderProps>) =>
    renderToStaticMarkup(createElement(AdminHeader, { username: 'admin-user', siteHref: '/', attention: 0, onSignOut: () => {}, ...props }))
  const tag = (html: string, re: RegExp) => re.exec(html)?.[0] ?? ''
  const attr = (t: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(t)?.[1]

  it('holds the controls only: no heading (the title is in <main>)', () => {
    const html = render({})
    expect(html).toMatch(/^<header /)
    expect(html).not.toMatch(/<h[1-6]/)
  })

  it('shows the bell only while a job needs attention, linking to the jobs', () => {
    expect(render({ attention: 0 })).not.toContain('href="#/jobs"')
    const bell = tag(render({ attention: 2 }), /<a [^>]*href="#\/jobs"[^>]*>/)
    expect(attr(bell, 'aria-label')).toBe('2 jobs need attention')
    expect(attr(tag(render({ attention: 1 }), /<a [^>]*href="#\/jobs"[^>]*>/), 'aria-label')).toBe('1 job needs attention')
    // the count on the bell: a white pill, as the redesign draws its pills
    const pill = (/<span aria-hidden="true" class="([^"]*)">2<\/span>/.exec(render({ attention: 2 }))?.[1] ?? '').split(' ')
    expect(pill).toEqual(expect.arrayContaining(['rounded-full', 'bg-brand-600', 'text-on-brand']))
  })

  it('switches the theme and opens the account menu', () => {
    const html = render({})
    // the server's theme is light (useResolvedTheme's snapshot)
    expect(html).toMatch(/<button type="button" aria-label="Switch to dark theme"/)
    const account = tag(html, /<button [^>]*aria-haspopup="menu"[^>]*>/)
    expect(attr(account, 'aria-expanded')).toBe('false')
    expect(attr(account, 'aria-label')).toBe('Account: admin-user')
    // the menu itself opens on a click
    expect(html).not.toContain('role="menu"')
  })

  it('keeps the open account menu clear of the phone rail, down to 320 px', () => {
    // the menu opens on a click, so its classes are read from the source: the panel is right-aligned
    // to the account button at the header's right gutter, and below md the fixed 64 px rail (z-50)
    // covers the column's left edge; a 256 px panel at 320 px started at 48 px, under the rail
    const panel = /<div className="([^"]*origin-top-right[^"]*)">/.exec(shellSource)?.[1].split(' ') ?? []
    expect(panel).toEqual(expect.arrayContaining(['absolute', 'right-0', 'w-64']))
    const cap = panel.find((c) => c.startsWith('max-w-'))
    expect(cap).toBe('max-w-[calc(100vw-6rem)]')
    expect(shellSource).toContain('max-md:pl-16')
    const row = tag(render({}), /<div class="[^"]*justify-end[^"]*">/)
    expect(attr(row, 'class')?.split(' ')).toContain('px-4')
    const RAIL = 64
    const GUTTER = 16
    for (const vw of [320, 340, 375]) {
      const width = Math.min(256, vw - 96)
      const left = vw - GUTTER - width
      expect(left, `${vw} px`).toBeGreaterThanOrEqual(RAIL + GUTTER)
    }
    // from 352 px up the cap no longer bites
    expect(Math.min(256, 352 - 96)).toBe(256)
  })
})

describe('the shell’s card', () => {
  const noop = () => {}
  const shell = (card?: ReactNode) =>
    renderToStaticMarkup(createElement(AdminShell, { route: { view: 'jobs' }, username: 'admin-user', onSignOut: noop, onAuthLost: noop, siteHref: '/', card }))
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
  /** The opening tag of the element holding the one that starts at `index`: a balanced walk back over the tags. */
  function parentTag(html: string, index: number): string {
    let depth = 0
    for (const [tag, closing, name] of [...html.slice(0, index).matchAll(/<(\/?)([a-z][a-z0-9-]*)[^>]*>/g)].reverse()) {
      if (tag.endsWith('/>') || VOID.has(name)) continue
      if (closing) depth++
      else if (depth === 0) return tag
      else depth--
    }
    return ''
  }

  it('sits in the content column with <main>, which is inert while the phone sidebar is open over it', () => {
    const html = shell(createElement(SessionEndedCard, { onOpen: noop }))
    const card = html.indexOf('<section aria-label="Session ended"')
    expect(card).toBeGreaterThan(html.indexOf('</main>'))
    const column = parentTag(html, card)
    // the column AdminShell marks inert={sidebar.overlay} (a static render has the overlay closed)
    expect(column).toMatch(/^<div class="[^"]*\bflex-col\b[^"]*">$/)
    expect(parentTag(html, html.indexOf('<main id="main"'))).toBe(column)
    // the phone spacer ends the column too, under <main>
    expect(parentTag(html, html.indexOf('<div aria-hidden="true" class="h-40 md:hidden">'))).toBe(column)
  })

  it('keeps a field that Tab brings into view above the card, not under it', () => {
    // the page's scroll padding at the bottom counts --app-pinned-h (index.css; the lesson's Up next bar sets it too)
    expect(css).toMatch(/scroll-padding-bottom:[^;]*var\(--app-pinned-h\b/)
    // the card sets it to the room it takes, its height and the 1rem under it (bottom-4), while it is mounted
    expect(shell(createElement(SessionEndedCard, { onOpen: noop }))).toMatch(/<section aria-label="Session ended" class="fixed [^"]*\bbottom-4\b/)
    expect(signInSource).toContain("root.style.setProperty('--app-pinned-h', `calc(${el.offsetHeight}px + 1rem)`)")
    expect(signInSource).toContain('new ResizeObserver(set)')
    expect(signInSource).toContain("root.style.removeProperty('--app-pinned-h')")
  })

  it('draws nothing without one, and never the dialog (an inert ancestor would leave it unusable)', () => {
    expect(shell()).not.toContain('Session ended')
    expect(shell(createElement(SessionEndedCard, { onOpen: noop }))).not.toContain('<dialog')
  })
})

describe('the gates’ frame', () => {
  // the children go in as createElement's third argument, as JSX passes them
  const render = (siteHref: string | null) =>
    renderToStaticMarkup(createElement(AdminGateFrame, { siteHref } as ComponentProps<typeof AdminGateFrame>, 'The gate'))

  it('puts the gate in <main id="main">, which the sign-in dialog and sign-out focus', () => {
    const html = render('/')
    expect(html).toMatch(/<main id="main" tabindex="-1"[^>]*><div [^>]*>The gate<\/div><\/main>/)
    expect(html).toMatch(/<a href="\/" aria-label="Tangent home"/)
  })

  it('shows the mark without a link on a host that is not the site', () => {
    const html = render(null)
    expect(html).not.toContain('<a ')
    expect(html).toContain('<main id="main" tabindex="-1"')
  })
})
