/**
 * Which setting the ring shows: the pages' defaults (useStagePage) and the section triggers
 * (useStageSection), checked on scroll and resize and handed to the engine. No React and no three.
 */
import type { RefObject } from 'react'
import type { StageEngine } from './engine'
import { configKey, pickActiveConfig, type StageTrigger } from './stageMath'
import type { LessonRoom, StageConfig } from './types'

/** What pages talk to (through the hooks). */
export interface StageRegistry {
  setPage(id: string, config: StageConfig | null): void
  removePage(id: string): void
  setSection(id: string, ref: RefObject<HTMLElement | null>, config: StageConfig): void
  removeSection(id: string): void
  focusLesson(lessonId: string | null, room?: LessonRoom | null): void
}

interface Section {
  ref: RefObject<HTMLElement | null>
  config: StageConfig
  order: number
}

export class StageStore {
  private pages = new Map<string, StageConfig | null>()
  private sections = new Map<string, Section>()
  private seq = 0
  private engine: StageEngine | null = null
  private listener: ((config: StageConfig | null) => void) | null = null
  private activeKey = ''
  private active: StageConfig | null = null
  private focus: string | null = null
  private focusRoom: LessonRoom | null = null
  private raf = 0

  readonly registry: StageRegistry = {
    setPage: (id, config) => {
      this.pages.delete(id)
      this.pages.set(id, config)
      this.schedule()
    },
    removePage: (id) => {
      if (this.pages.delete(id)) this.schedule()
    },
    setSection: (id, ref, config) => {
      this.sections.set(id, { ref, config, order: this.seq++ })
      this.schedule()
    },
    removeSection: (id) => {
      if (this.sections.delete(id)) this.schedule()
    },
    focusLesson: (lessonId, room = null) => {
      this.focus = lessonId
      this.focusRoom = room
      this.engine?.focusLesson(lessonId, room)
    },
  }

  /** Starts listening to the page; returns the cleanup. `listener` hears every change of the active setting. */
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
    engine.setConfig(this.active)
    if (this.focus) engine.focusLesson(this.focus, this.focusRoom)
  }

  private schedule() {
    if (this.raf || typeof window === 'undefined') return
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      this.recompute()
    })
  }

  private recompute() {
    const triggers: StageTrigger<StageConfig>[] = []
    for (const section of this.sections.values()) {
      const el = section.ref.current
      if (!el || el.getClientRects().length === 0) continue
      triggers.push({ top: el.getBoundingClientRect().top, order: section.order, config: section.config })
    }
    let fallback: StageConfig | null = null
    for (const config of this.pages.values()) fallback = config
    const active = pickActiveConfig(triggers, window.innerHeight, fallback)
    const key = configKey(active)
    if (key === this.activeKey) return
    this.activeKey = key
    this.active = active
    this.engine?.setConfig(active)
    this.listener?.(active)
  }
}
