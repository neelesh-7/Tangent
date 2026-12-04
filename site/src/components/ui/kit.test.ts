/**
 * The restyled UI kit (docs/REDESIGN.md section 3): every button look keeps its text at 4.5:1 on
 * its own fill, at rest and on hover, on the page and both panels in both themes; outlines and the
 * focus ring keep 3:1; sizes keep the 44 px touch target; the danger button is never white on
 * white; badges, tabs and cards follow the same tokens. PageHeader and Columns render the right
 * headings and markup, with no em dashes. (Rendered to static markup: the tests run without a DOM.)
 */
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
// vitest returns the stylesheet's real text only because vite.config.ts lists it under test.css.include
import css from '../../index.css?raw'
import { buttonClass, cardClass, inputClass, sectionTitleClass, tintedCardClass, type ButtonTone } from '../progress/styles'
import { Badge, type BadgeTone } from './Badge'
import { BUTTON_VARIANTS, buttonClasses, type ButtonSize, type ButtonVariant } from './buttonClasses'
import { Card } from './Card'
import { Columns, type ColumnItem } from './Columns'
import { EmptyState } from './EmptyState'
import { PageHeader, type PageHeaderProps } from './PageHeader'
import { Tabs } from './Tabs'

// ---------------------------------------------------------------------------
// Tokens and contrast
// ---------------------------------------------------------------------------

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
/** CSS brightness(): every channel times `factor`. */
function dim(hex: string, factor: number): string {
  return `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * factor)).toString(16).padStart(2, '0')).join('')}`
}

/** The `--color-*: #hex` values declared inside the first block of index.css that opens with `opener`. */
function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start < 0) throw new Error(`index.css has no "${opener}" block`)
  const body = css.slice(start, css.indexOf('\n  }', start))
  return Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]))
}
const LIGHT = block('@theme {')
const THEMES = [
  { name: 'grey', dark: false, colours: LIGHT },
  { name: 'graphite', dark: true, colours: { ...LIGHT, ...block(":root[data-theme='dark'] {") } },
  { name: 'graphite (device setting)', dark: true, colours: { ...LIGHT, ...block(":root:not([data-theme='light']) {") } },
]
type Theme = (typeof THEMES)[number]
const PAGE = ['canvas', 'surface', 'surface-2']
const WHITE_FOOTER = '#ffffff'

function hex(theme: Theme, name: string): string {
  if (name === 'white') return '#ffffff'
  if (name === 'black') return '#000000'
  const value = theme.colours[name]
  if (!value) throw new Error(`--color-${name} is not a hex token in index.css`)
  return value
}

/** Every class in a class string. */
const classesOf = (s: string) => s.split(/\s+/).filter(Boolean)

/**
 * The colour token a class string paints for `utility` (bg, text, border, ring, outline) in a theme
 * and state: `dark:` classes win in graphite, `hover:` classes on hover (falling back to rest).
 * Only colour tokens count (text-sm or border-2 are not colours); `transparent` is null.
 */
function painted(classes: string[], utility: string, theme: Theme, state: 'rest' | 'hover' = 'rest'): string | null | undefined {
  const pick = (prefix: string) => {
    const re = new RegExp(`^${prefix.replace(/[:]/g, '\\:')}${utility}-([a-z][\\w-]*)$`)
    for (const c of classes) {
      const m = re.exec(c)
      if (!m) continue
      if (m[1] === 'transparent') return null
      if (m[1] in theme.colours || m[1] === 'white' || m[1] === 'black') return m[1]
    }
    return undefined
  }
  const order = [
    ...(state === 'hover' ? [...(theme.dark ? ['dark:hover:'] : []), 'hover:'] : []),
    ...(theme.dark ? ['dark:'] : []),
    '',
  ]
  for (const prefix of order) {
    const found = pick(prefix)
    if (found !== undefined) return found
  }
  return undefined
}

/**
 * Text-on-fill problems of a button look: in every theme, on the page and both panels (a
 * transparent button shows the panel behind it), at rest and on hover.
 */
function textProblems(name: string, classString: string): string[] {
  const classes = classesOf(classString)
  const brightness = /^hover:brightness-(\d+)$/.exec(classes.find((c) => c.startsWith('hover:brightness-')) ?? '')
  const low: string[] = []
  for (const theme of THEMES) {
    for (const backdrop of PAGE) {
      for (const state of ['rest', 'hover'] as const) {
        const fillName = painted(classes, 'bg', theme, state)
        const textName = painted(classes, 'text', theme, state)
        if (!textName) {
          low.push(`${name}: no text colour`)
          continue
        }
        let fill = fillName ? hex(theme, fillName) : hex(theme, backdrop)
        let text = hex(theme, textName)
        if (state === 'hover' && brightness) {
          fill = dim(fill, Number(brightness[1]) / 100)
          text = dim(text, Number(brightness[1]) / 100)
        }
        const ratio = contrast(text, fill)
        if (ratio < 4.5) low.push(`${theme.name}, ${state}, on ${backdrop}: ${name} ${textName} on ${fillName ?? backdrop} is ${ratio.toFixed(2)}:1`)
      }
    }
  }
  return low
}

/** An outline's border (secondary, danger-outline, outline badge) at 3:1 on the page and both panels. */
function borderProblems(name: string, classString: string): string[] {
  const classes = classesOf(classString)
  const low: string[] = []
  for (const theme of THEMES) {
    const border = painted(classes, 'border', theme)
    if (!border) continue
    for (const backdrop of PAGE) {
      const ratio = contrast(hex(theme, border), hex(theme, backdrop))
      if (ratio < 3) low.push(`${theme.name}: ${name} border ${border} on ${backdrop} is ${ratio.toFixed(2)}:1`)
    }
  }
  return low
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

const VARIANTS = Object.keys(BUTTON_VARIANTS) as ButtonVariant[]
const SIZES: ButtonSize[] = ['sm', 'md', 'lg', 'icon', 'icon-sm']
const TONES: ButtonTone[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-outline']

describe('button looks', () => {
  it('are read by checks that catch a bad pair (white on the white brand, a pale outline)', () => {
    expect(textProblems('bad', 'bg-brand-600 text-ink')).not.toEqual([])
    expect(textProblems('bad hover', 'bg-transparent text-ink hover:bg-brand-600')).not.toEqual([])
    expect(borderProblems('bad', 'border border-line')).not.toEqual([])
  })

  it('are the white pill, the outline pill, the underlined ghost and the two danger looks; the unused accent pill is gone', () => {
    expect(VARIANTS.sort()).toEqual(['danger', 'danger-outline', 'ghost', 'primary', 'secondary'])
    // the same five as progress/styles.ts, so a <Button> and a buttonClass() offer the same looks
    expect([...VARIANTS].sort()).toEqual([...TONES].sort())
  })

  it('keep their text at 4.5:1 on their fill, at rest and on hover, on the page and both panels, in every theme', () => {
    const low = VARIANTS.flatMap((variant) => SIZES.flatMap((size) => textProblems(`${variant} ${size}`, buttonClasses({ variant, size }))))
    expect(low).toEqual([])
  })

  it('draw a white pill with the page grey on it (primary) and an outline pill (secondary)', () => {
    const primary = classesOf(buttonClasses({ variant: 'primary' }))
    expect(primary).toEqual(expect.arrayContaining(['bg-brand-600', 'text-on-brand', 'rounded-full']))
    const secondary = classesOf(buttonClasses({ variant: 'secondary' }))
    expect(secondary).toEqual(expect.arrayContaining(['border', 'bg-transparent', 'text-ink', 'rounded-full']))
    for (const theme of THEMES) {
      expect(hex(theme, 'brand-600'), theme.name).toBe('#ffffff')
      expect(hex(theme, painted(secondary, 'border', theme) ?? ''), `${theme.name}: the outline is white`).toBe('#ffffff')
    }
    expect(classesOf(buttonClasses({ variant: 'ghost' }))).toContain('underline')
  })

  it('outline the secondary and danger-outline buttons at 3:1 on the page and both panels', () => {
    const low = (['secondary', 'danger-outline'] as const).flatMap((variant) => borderProblems(variant, buttonClasses({ variant })))
    expect(low).toEqual([])
  })

  it('fill the danger button with the danger mark and near-black text, never white on white', () => {
    const danger = classesOf(buttonClasses({ variant: 'danger' }))
    expect(danger).toEqual(expect.arrayContaining(['bg-danger-mark', 'text-on-mark']))
    for (const theme of THEMES) {
      const fill = hex(theme, 'danger-mark')
      // the fill reads as a colour of its own, apart from the white primary pill
      expect(contrast(fill, '#ffffff'), `${theme.name}: danger fill against white`).toBeGreaterThan(1.3)
      expect(contrast(hex(theme, 'on-mark'), fill), theme.name).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('show the focus ring on the page, both panels, a white pill and the white footer', () => {
    for (const variant of VARIANTS) {
      const classes = classesOf(buttonClasses({ variant }))
      expect(classes, variant).toEqual(
        expect.arrayContaining(['focus-visible:outline-2', 'focus-visible:outline-offset-2', 'focus-visible:outline-brand-500', 'focus-visible:ring-2', 'focus-visible:ring-canvas']),
      )
    }
    const low: string[] = []
    for (const theme of THEMES) {
      // the white outline on the page and panels; the page-coloured ring inside it on white
      for (const bg of PAGE) if (contrast(hex(theme, 'brand-500'), hex(theme, bg)) < 3) low.push(`${theme.name}: outline on ${bg}`)
      if (contrast(hex(theme, 'canvas'), WHITE_FOOTER) < 3) low.push(`${theme.name}: inner ring on white`)
      if (contrast(hex(theme, 'canvas'), hex(theme, 'brand-600')) < 3) low.push(`${theme.name}: inner ring around a white pill`)
    }
    expect(low).toEqual([])
  })

  it('keep the 44 px touch target in every size, wrapping or not', () => {
    const target: Record<ButtonSize, string[]> = {
      sm: ['pointer-coarse:h-11', 'pointer-coarse:min-w-11'],
      md: ['h-11', 'min-w-11'],
      lg: ['h-13', 'min-w-13'],
      icon: ['size-11'],
      'icon-sm': ['pointer-coarse:size-11'],
    }
    for (const variant of VARIANTS) {
      for (const size of SIZES) {
        expect(classesOf(buttonClasses({ variant, size })), `${variant} ${size}`).toEqual(expect.arrayContaining(target[size]))
        const wrapped = classesOf(buttonClasses({ variant, size, wrap: true })).join(' ')
        expect(wrapped, `${variant} ${size} wrapped`).toMatch(size === 'icon' ? /\bsize-11\b/ : size === 'icon-sm' ? /pointer-coarse:size-11/ : size === 'lg' ? /\bmin-h-13\b/ : /(^|\s)(pointer-coarse:)?min-h-11\b/)
      }
    }
  })

  it('are flat: no shadows, and no lift on press', () => {
    for (const variant of VARIANTS) {
      const classes = classesOf(buttonClasses({ variant }))
      expect(classes.filter((c) => /(^|:)shadow-/.test(c) || /translate-y/.test(c)), variant).toEqual([])
    }
  })
})

describe('progress/styles buttons (progress, account, settings, privacy and the admin)', () => {
  it('keep their text at 4.5:1 on their fill, at rest and on hover, in every theme', () => {
    const low = TONES.flatMap((tone) => (['sm', 'md'] as const).flatMap((size) => textProblems(`${tone} ${size}`, buttonClass(tone, size))))
    expect(low).toEqual([])
  })

  it('look like the kit: the same colours as <Button>', () => {
    // the colour classes only (bg, text, border, decoration and ring in a token colour), with their variants
    const colours = (s: string) =>
      classesOf(s).filter((c) => {
        const m = /^(?:[\w-]+:)*(?:bg|text|border|ring|outline)-([a-z][\w-]*)$/.exec(c)
        return !!m && (m[1] in LIGHT || m[1] === 'transparent')
      })
    for (const tone of TONES) expect(colours(buttonClass(tone)), tone).toEqual(colours(buttonClasses({ variant: tone })))
  })

  it('give the danger button a readable fill (it was the pale danger tint with grey text)', () => {
    const danger = classesOf(buttonClass('danger'))
    expect(danger).toEqual(expect.arrayContaining(['bg-danger-mark', 'text-on-mark']))
    expect(danger).not.toContain('bg-danger')
    expect(borderProblems('danger-outline', buttonClass('danger-outline'))).toEqual([])
  })

  it('keep the 44 px touch target on touch screens', () => {
    for (const tone of TONES) {
      expect(classesOf(buttonClass(tone, 'sm')), tone).toEqual(expect.arrayContaining(['pointer-coarse:min-h-11', 'pointer-coarse:min-w-11']))
      expect(classesOf(buttonClass(tone, 'md')), tone).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']))
    }
  })

  it('make panels flat, with an invalid field marked in a colour that shows', () => {
    for (const s of [cardClass, tintedCardClass('brand'), tintedCardClass('accent')]) {
      expect(classesOf(s).filter((c) => c.includes('shadow')), s).toEqual([])
      expect(classesOf(s), s).toContain('border')
    }
    expect(classesOf(inputClass)).toEqual(expect.arrayContaining(['border-field', 'aria-invalid:border-danger-mark', 'min-h-11']))
    for (const theme of THEMES) {
      for (const bg of PAGE) expect(contrast(hex(theme, 'danger-mark'), hex(theme, bg)), `${theme.name}: invalid border on ${bg}`).toBeGreaterThanOrEqual(3)
    }
    expect(classesOf(sectionTitleClass)).toEqual(expect.arrayContaining(['font-medium', 'text-ink']))
  })

  it('draw the white focus outline on a text field, valid or invalid', () => {
    const classes = classesOf(inputClass)
    // in Tailwind v4 an outline-none (any variant) sets the outline style to none, and the
    // focus-visible width then draws nothing: the field kept only a 1.45:1 border change in grey
    // and no change at all when invalid
    expect(classes.filter((c) => /(^|:)outline-(none|hidden)$/.test(c))).toEqual([])
    expect(classes).toEqual(expect.arrayContaining(['focus-visible:outline-2', 'focus-visible:outline-solid', 'focus-visible:outline-brand-500']))
    // no aria-invalid variant takes the outline away
    expect(classes.filter((c) => c.startsWith('aria-invalid:') && c.includes('outline'))).toEqual([])
    for (const theme of THEMES) {
      for (const bg of PAGE) expect(contrast(hex(theme, 'brand-500'), hex(theme, bg)), `${theme.name}: field outline on ${bg}`).toBeGreaterThanOrEqual(3)
    }
  })
})

// ---------------------------------------------------------------------------
// Badges, tabs, cards, empty state
// ---------------------------------------------------------------------------

/** The class attribute of the first element in `html` that matches `tag`. */
function classAttr(html: string, tag = '[a-z0-9]+'): string {
  return new RegExp(`<${tag}\\b[^>]*class="([^"]*)"`).exec(html)?.[1] ?? ''
}

describe('badges', () => {
  const TONES_B: BadgeTone[] = ['neutral', 'brand', 'accent', 'success', 'danger', 'warning', 'outline']

  it('are pills whose text reads at 4.5:1 on their fill (or on the page and panels, for the outline)', () => {
    const low = TONES_B.flatMap((tone) => {
      const classes = classAttr(renderToStaticMarkup(createElement(Badge, { tone }, 'Best 90%')))
      expect(classesOf(classes), tone).toEqual(expect.arrayContaining(['rounded-full', 'border', 'font-medium']))
      return textProblems(`badge ${tone}`, classes)
    })
    expect(low).toEqual([])
  })

  it('outline the outline badge at 3:1', () => {
    expect(borderProblems('outline badge', classAttr(renderToStaticMarkup(createElement(Badge, { tone: 'outline' }, 'Extension'))))).toEqual([])
  })
})

describe('tabs', () => {
  const render = (variant: 'pill' | 'underline') =>
    renderToStaticMarkup(
      createElement(Tabs, {
        label: 'Views',
        variant,
        tabs: [
          { id: 'a', label: 'Overview', panel: 'A' },
          { id: 'b', label: 'Activity', panel: 'B' },
        ],
      }),
    )
  const tabClasses = (html: string) => [...html.matchAll(/<button [^>]*role="tab" aria-selected="(true|false)"[^>]*class="([^"]*)"/g)].map((m) => ({ selected: m[1] === 'true', classes: classesOf(m[2]) }))

  it('are 44 px tall in both variants', () => {
    for (const variant of ['pill', 'underline'] as const) {
      const tabs = tabClasses(render(variant))
      expect(tabs).toHaveLength(2)
      for (const tab of tabs) expect(tab.classes, variant).toContain('min-h-11')
    }
  })

  it('underline the chosen tab in white, at 3:1 on the page and both panels', () => {
    const chosen = tabClasses(render('underline')).find((t) => t.selected)
    expect(chosen?.classes).toEqual(expect.arrayContaining(['border-b-2', 'border-brand-600']))
    for (const theme of THEMES) for (const bg of PAGE) expect(contrast(hex(theme, 'brand-600'), hex(theme, bg)), `${theme.name} ${bg}`).toBeGreaterThanOrEqual(3)
  })

  it('scroll the line list inside a box with room for the focus outline and the underline', () => {
    const html = render('underline')
    // the scroll box wraps the list: overflow clips at the padding edge, so the outline (2 px, 2 px
    // out) needs 4 px of padding, and the underline must sit on a line that is not the scroll box's
    const m = /<div class="([^"]*)"><div role="tablist" aria-label="Views" class="([^"]*)"/.exec(html)
    expect(m).not.toBeNull()
    const [wrap, list] = [classesOf(m?.[1] ?? ''), classesOf(m?.[2] ?? '')]
    expect(wrap).toEqual(expect.arrayContaining(['overflow-x-auto', 'p-1', '-m-1', 'no-scrollbar']))
    expect(list).toEqual(expect.arrayContaining(['border-b', 'border-line']))
    expect(list.filter((c) => c.startsWith('overflow'))).toEqual([])
    expect(tabClasses(html).every((t) => !t.classes.some((c) => /^focus-visible:-?outline-offset-/.test(c)))).toBe(true)
  })

  it('make the pill a rounded pill group', () => {
    const html = render('pill')
    expect(classesOf(/role="tablist"[^>]*class="([^"]*)"/.exec(html)?.[1] ?? '')).toEqual(expect.arrayContaining(['rounded-full', 'w-fit']))
    expect(tabClasses(html).every((t) => t.classes.includes('rounded-full'))).toBe(true)
  })
})

describe('cards', () => {
  const render = (props: Record<string, unknown>) => classesOf(classAttr(renderToStaticMarkup(createElement(Card, props, 'Body'))))

  it('are flat panels with a line border and no heavy shadow; the three tones still differ', () => {
    const tones = (['raised', 'flat', 'muted'] as const).map((tone) => render({ tone }))
    for (const classes of tones) {
      expect(classes).toEqual(expect.arrayContaining(['border', 'border-line', 'rounded-card']))
      expect(classes.filter((c) => /^shadow-(card|lift|pop)$/.test(c))).toEqual([])
    }
    expect(new Set(tones.map((c) => c.join(' '))).size).toBe(3)
  })

  it('answer hover with the border and a tint, never by lifting', () => {
    const classes = render({ interactive: true })
    expect(classes).toEqual(expect.arrayContaining(['hover:border-field', 'hover:bg-surface-2']))
    expect(classes.filter((c) => /translate|shadow-lift/.test(c))).toEqual([])
  })
})

describe('empty state', () => {
  it('titles in the medium size at the level asked for', () => {
    const html = renderToStaticMarkup(createElement(EmptyState, { title: 'No mistakes yet', level: 1 }, 'Nothing to review.'))
    expect(html).toMatch(/<h1 class="text-medium text-ink">No mistakes yet<\/h1>/)
  })
})

// ---------------------------------------------------------------------------
// PageHeader and Columns
// ---------------------------------------------------------------------------

const EM_DASH = '—'

function header(props: PageHeaderProps): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(PageHeader, props)))
}

describe('PageHeader', () => {
  it('renders an h1 in the large size by default (owner, Nov 28: page titles much smaller), with the eyebrow in the left column before it', () => {
    const html = header({ eyebrow: 'Lesson 1.5', title: 'The derivative from first principles', titleId: 'page-title' })
    expect(html).toMatch(/<p class="text-label [^"]*">Lesson 1\.5<\/p><h1 id="page-title" class="text-large text-ink md:row-start-1 md:col-start-2">The derivative from first principles<\/h1>/)
    expect(html).not.toContain('text-huge')
    expect(classAttr(html, 'div')).toContain('md:grid-cols-[var(--left-col)_minmax(0,1fr)]')
    expect(html.match(/<h[1-6]\b/g)).toEqual(['<h1'])
  })

  it('sets a long name such as a unit title in the large size on phones too (Nov 29: no smaller size for long titles)', () => {
    const long = 'Derivatives of Exponential & Logarithmic Functions'
    const html = header({ eyebrow: 'Unit 3', title: long })
    expect(html).toMatch(/<h1 class="text-large text-ink md:row-start-1 md:col-start-2">Derivatives of Exponential &amp; Logarithmic Functions<\/h1>/)
    expect(html).not.toMatch(/text-(huge|medium)/)
    // the eyebrow keeps its place in the left column
    expect(html).toMatch(/<p class="text-label [^"]*">Unit 3<\/p><h1 /)
    // the retired "large" option (medium under 640 px) changes nothing now
    expect(header({ eyebrow: 'Unit 3', title: long, titleSize: 'large' })).toBe(html)
    expect(header({ title: 'Units', titleSize: 'page' })).toBe(header({ title: 'Units' }))
  })

  it('takes a heading level', () => {
    expect(header({ title: 'Your data', level: 2 })).toMatch(/<h2 class="text-large text-ink md:row-start-1 md:col-span-2">Your data<\/h2>/)
    expect(header({ title: 'Units', level: 3 })).toContain('<h3 ')
  })

  it('starts the title at the content edge when there is no eyebrow, and leaves out what is not given', () => {
    const html = header({ title: 'Units' })
    expect(html).toContain('md:col-span-2')
    expect(html).not.toContain('text-label')
    expect(html).not.toMatch(/<p\b/)
  })

  it('puts the description, extra content and actions under the title, in its column', () => {
    const html = header({
      eyebrow: 'Unit 2',
      title: 'Derivatives',
      description: 'Rates of change, from the limit definition to the rules.',
      actions: createElement('a', { href: '/units' }, 'All units'),
      children: createElement('span', null, '9 lessons'),
    })
    expect(html).toMatch(/<div class="mt-2 min-w-0 md:mt-0 md:col-start-2"><p class="max-w-\[62ch\] text-body text-muted">Rates of change, from the limit definition to the rules\.<\/p><div class="mt-5"><span>9 lessons<\/span><\/div><div class="flex flex-wrap items-center gap-3 mt-6"><a href="\/units">All units<\/a><\/div><\/div>/)
    expect(header({ title: 'Progress', description: 'Short lead.', descriptionSize: 'medium' })).toContain('<p class="max-w-[34ch] text-medium text-muted">Short lead.</p>')
  })

  it('renders as is without a DOM (motion has nothing to hide) and has no em dashes', () => {
    const html = header({ eyebrow: 'Lesson 2.1', title: 'Limits', description: 'Approaching a value.' })
    expect(html).not.toContain('visibility')
    expect(html).not.toContain('opacity')
    expect(html).not.toContain(EM_DASH)
  })
})

describe('Columns', () => {
  const ITEMS: ColumnItem[] = [
    { title: 'Learn', body: 'Short video lessons with notes and a transcript.' },
    { title: 'Practice', body: 'Questions with instant feedback and worked solutions.' },
  ]
  const render = (props: { items: ColumnItem[]; level?: 2 | 3 | 4; offset?: boolean }) => renderToStaticMarkup(createElement(Columns, props))

  it('renders two columns of a medium h3 title over body text, stacking on phones', () => {
    const html = render({ items: ITEMS })
    expect(classesOf(classAttr(html, 'div'))).toEqual(expect.arrayContaining(['grid', 'grid-cols-1', 'md:grid-cols-2']))
    expect([...html.matchAll(/<h3 class="text-medium text-ink">([^<]*)<\/h3><p class="mt-4 text-body text-muted">/g)].map((m) => m[1])).toEqual(['Learn', 'Practice'])
    expect(html).not.toContain('data-speed')
    expect(html).not.toContain(EM_DASH)
  })

  it('takes three columns, a heading level and the row offset', () => {
    const html = render({ items: [...ITEMS, { title: 'Check', body: 'Unit tests and a practice exam.' }], level: 2, offset: true })
    expect(classesOf(classAttr(html, 'div'))).toEqual(expect.arrayContaining(['md:grid-cols-2', 'lg:grid-cols-3', 'pl-[calc(var(--left-col)+var(--col-gap))]']))
    expect(html.match(/<h2 /g)).toHaveLength(3)
  })

  it('marks a drifting column with its data-speed, and keeps a body that is not a string as is', () => {
    const body: ReactNode = createElement('ul', null, createElement('li', null, 'Notes'))
    const html = render({ items: [{ ...ITEMS[0], speed: 0.95 }, { title: 'Practice', body }] })
    expect(html).toMatch(/<div data-speed="0\.95" class="min-w-0"><h3 [^>]*>Learn<\/h3>/)
    expect(html).toContain('<div class="mt-4 text-body text-muted"><ul><li>Notes</li></ul></div>')
    expect(html.match(/data-speed/g)).toHaveLength(1)
  })
})
