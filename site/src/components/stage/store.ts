/**
 * Which setting the ring shows: the pages' defaults (useStagePage) and the section triggers
 * (useStageSection), blended with the scroll (blendConfigs) on every scroll frame and resize, and
 * handed to the engine. No React and no three.
 */
import type { RefObject } from 'react'
import type { StageEngine } from './engine'
import { blendConfigs, configKey, sectionHolds, type StageBlend, type StageTrigger } from './stageMath'
import type { Rect, StageConfig } from './types'

/** What pages talk to (through the hooks). */
export interface StageRegistry {
  setPage(id: string, config: StageConfig | null): void
  removePage(id: string): void
  setSection(id: string, ref: RefObject<HTMLElement | null>, config: StageConfig, options?: StageSectionOptions): void
  removeSection(id: string): void
  /**
   * open a lesson's card in place on the ring or in the array (a lesson row has hover, focus or the
   * reading line), or none; `open` false: only centre the array on it, without opening it
   */
  focusLesson(lessonId: string | null, open?: boolean): void
  /** whether the section with this ref holds the ring by itself now (stageMath sectionHolds) */
  holds(ref: RefObject<HTMLElement | null>): boolean
  /** hear every change of what holds the ring; returns the cleanup */
  watchHolds(listener: () => void): () => void
  /** the lesson whose card the mouse is over in the units array (the engine says), or null */
  pointed(): string | null
  /** hear every change of it; returns the cleanup */
  watchPointed(listener: () => void): () => void
  /**
   * the units array's open card on screen (px, viewport: as drawn and where it is growing to),
   * written to `out`; false when there is none (hover intent: a mouse heading for it keeps its row)
   */
  openCardBox(out: Rect): boolean
}

/** How a section's setting blends in (useStageSection). */
export interface StageSectionOptions {
  /**
   * where the blend starts: the section's top this far down the viewport (a share of its height;
   * the bottom, 1, by default). Lower starts it later, once more of the section is on screen.
   */
  from?: number
  /** how far its top scrolls while it blends in (a share of the viewport's height; 0.65 by default) */
  span?: number
}

/** What the engine gets on every scroll frame: the blend, the browse section and the units section (where cards open), if the page has them. */
export interface StageFrame {
  blend: StageBlend
  browse: HTMLElement | null
  /** the section whose setting is the array (the units section): a mouse over a card there opens it */
  array: HTMLElement | null
}

interface Section {
  ref: RefObject<HTMLElement | null>
  config: StageConfig
  order: number
  from?: number
  span?: number
}

export class StageStore {
  private pages = new Map<string, StageConfig | null>()
  private sections = new Map<string, Section>()
  private seq = 0
  private engine: StageEngine | null = null
  private listener: ((config: StageConfig | null) => void) | null = null
  private activeKey = ''
  private frame: StageFrame | null = null
  private focus: string | null = null
  private focusOpen = true
  private raf = 0
  /** the section (by its ref) that holds the ring by itself, if any */
  private holder: RefObject<HTMLElement | null> | null = null
  private holdListeners = new Set<() => void>()
  private pointedLesson: string | null = null
  private pointListeners = new Set<() => void>()

  readonly registry: StageRegistry = {
    setPage: (id, config) => {
      this.pages.delete(id)
      this.pages.set(id, config)
      this.schedule()
    },
    removePage: (id) => {
      if (this.pages.delete(id)) this.schedule()
    },
    setSection: (id, ref, config, options) => {
      this.sections.set(id, { ref, config, order: this.seq++, from: options?.from, span: options?.span })
      this.schedule()
    },
    removeSection: (id) => {
      if (this.sections.delete(id)) this.schedule()
    },
    focusLesson: (lessonId, open = true) => {
      this.focus = lessonId
      this.focusOpen = open
      this.engine?.focusLesson(lessonId, open)
    },
    holds: (ref) => this.holder === ref,
    watchHolds: (listener) => {
      this.holdListeners.add(listener)
      return () => this.holdListeners.delete(listener)
    },
    pointed: () => this.pointedLesson,
    watchPointed: (listener) => {
      this.pointListeners.add(listener)
      return () => this.pointListeners.delete(listener)
    },
    openCardBox: (out) => this.engine?.openCardBox(out) ?? false,
  }

  /** The engine: the mouse is over this lesson's card in the units array now (null: none). */
  point(lessonId: string | null) {
    if (lessonId === this.pointedLesson) return
    this.pointedLesson = lessonId
    for (const listener of [...this.pointListeners]) listener()
  }

  /** Starts listening to the page; returns the cleanup. `listener` hears every change of the dominant setting. */
  connect(listener: (config: StageConfig | null) => void): () => void {
    this.listener = listener
    this.activeKey = ''
    const onChange = () => this.schedule()
    window.addEventListener('scroll', onChange, { passive: true })
    window.addEventListener('resize', onChange, { passive: true })
    // sections move when content above them loads or opens
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onChange)
    ro?.observe(document.body)
    this.schedule()
    return () => {
      window.removeEventListener('scroll', onChange)
      window.removeEventListener('resize', onChange)
      ro?.disconnect()
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.listener = null
    }
  }

  attachEngine(engine: StageEngine | null) {
    this.engine = engine
    if (!engine) return
    engine.setFrame(this.frame)
    if (this.focus) engine.focusLesson(this.focus, this.focusOpen)
  }

  private schedule() {
    if (this.raf || typeof window === 'undefined') return
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      this.recompute()
    })
  }

  private recompute() {
    let fallback: StageConfig | null = null
    let explicitNone = false
    for (const config of this.pages.values()) {
      fallback = config
      explicitNone = config === null
    }
    const triggers: StageTrigger<StageConfig>[] = []
    const refs: RefObject<HTMLElement | null>[] = []
    let browse: HTMLElement | null = null
    let array: HTMLElement | null = null
    if (!explicitNone) {
      for (const section of this.sections.values()) {
        const el = section.ref.current
        if (!el || el.getClientRects().length === 0) continue
        triggers.push({ top: el.getBoundingClientRect().top, order: section.order, config: section.config, from: section.from, span: section.span })
        refs.push(section.ref)
        if (section.config.browse && !browse) browse = el
        if (section.config.layout === 'array' && !array) array = el
      }
    }
    const vh = window.innerHeight
    let holder: RefObject<HTMLElement | null> | null = null
    for (let k = 0; k < triggers.length && !holder; k++) if (sectionHolds(triggers, k, vh)) holder = refs[k]
    if (holder !== this.holder) {
      this.holder = holder
      for (const listener of [...this.holdListeners]) listener()
    }
    const blend = explicitNone ? null : blendConfigs(triggers, vh, fallback)
    this.frame = blend ? { blend, browse, array } : null
    this.engine?.setFrame(this.frame)
    const dominant = blend?.dominant ?? null
    const key = configKey(dominant)
    if (key === this.activeKey) return
    this.activeKey = key
    this.listener?.(dominant)
  }
}
