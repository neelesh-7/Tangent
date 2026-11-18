/**
 * Page views as anonymous counts: the route's page kind (never the address), the Eastern-time
 * hour, and for lesson and print pages the lesson or unit id. Mirrors the route table in App.tsx;
 * redirects return null (the page they land on is counted instead), and so does the admin
 * dashboard (/admin, never counted). Ids that don't resolve to a
 * published lesson, unit or skill are never sent.
 *
 * Also the two visit facts read from the browser and reduced to a class here, so nothing more
 * leaves it: the device class and where a tab came from (the referrer itself is never sent).
 */
import { torontoHour, type Device, type PageKind, type Source, type StatsTuple } from './contract'
import { findLessonBySlugs, getCourse, getLesson, getSkill, lessonIdFromKey, skillIdFromKey, unitIdFromKey, courseIdFromKey, courses } from '../../content'

export interface PageView {
  kind: PageKind
  /** what makes this view a new one: the same id twice in a row (a search parameter changing) is one view */
  id: string
  events: StatsTuple[]
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function findUnit(unitId: string) {
  for (const course of courses) {
    const unit = course.units.find((u) => u.id === unitId)
    if (unit) return unit
  }
  return undefined
}

function view(kind: PageKind, id: string, now: number, extra: StatsTuple[] = []): PageView {
  return { kind, id: `${kind}|${id}`, events: [['page', kind, 0, 1], ['page.hour', '', torontoHour(now), 1], ...extra] }
}

/** The counts for a page view at `pathname` + `search`, at time `now`; null for a redirect or the admin dashboard. */
export function pageEvents(pathname: string, search: string, now: number): PageView | null {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const parts = trimmed.split('/').filter(Boolean).map(decode)
  const head = (parts[0] ?? '').toLowerCase()
  const params = new URLSearchParams(search)
  const n = parts.length

  if (n === 0) return view('home', '', now)
  // the admin dashboard is never a counted page (consent.ts sends nothing there either)
  if (head === 'admin') return null
  if (n === 1) {
    switch (head) {
      case 'units':
        return view('units', '', now)
      case 'settings':
        return view('settings', '', now)
      case 'review':
        return view('review', params.get('lessonId') ?? '', now)
      case 'progress':
        return view('progress', '', now)
      case 'account':
        return view('account', '', now)
      case 'privacy':
        return view('privacy', '', now)
      case 'courses':
      case 'search':
        return null
    }
  }
  if (head === 'course') {
    if (n === 2) return null // the course page redirects to /units
    const course = getCourse(parts[1])
    if (n === 3) {
      const unit = course?.units.find((u) => u.slug === parts[2])
      return unit ? view('unit', unit.id, now) : view('not-found', trimmed, now)
    }
    if (n === 4) {
      const loc = findLessonBySlugs(parts[1], parts[2], parts[3])
      if (!loc) return view('not-found', trimmed, now)
      const id = loc.lesson.id
      return view('lesson', id, now, [
        ['lesson.view', id, 0, 1],
        ['lesson.open', id, 0, 1],
        ['lesson.day', id, 0, 1],
        ['journey', '', 2, 1],
        ['unit.reach', loc.unit.id, 0, 1],
      ])
    }
  }
  if (n === 2) {
    const arg = parts[1]
    switch (head) {
      case 'practice': {
        const lessonId = lessonIdFromKey(arg)
        const loc = getLesson(lessonId)
        const skillParam = params.get('skill')
        const skillId = skillParam && loc ? skillIdFromKey(lessonId, skillParam) : null
        if (skillId && loc?.lesson.skills.includes(skillId) && getSkill(skillId)) return view('skill-practice', skillId, now)
        return view('practice', loc ? lessonId : arg, now)
      }
      case 'quiz':
        return null
      case 'test':
        return view('test', `${unitIdFromKey(arg)}|${params.get('mode') === 'untimed' ? 'untimed' : 'timed'}`, now)
      case 'exam':
        return view('exam', courseIdFromKey(arg), now)
      case 'challenge':
        return view('challenge', courseIdFromKey(arg), now)
      case 'worksheet': {
        const loc = getLesson(lessonIdFromKey(arg))
        return view('worksheet', loc?.lesson.id ?? arg, now, loc ? [['print', loc.lesson.id, 0, 1]] : [])
      }
    }
  }
  if (n === 3 && head === 'print') {
    const kind = parts[1].toLowerCase()
    if (kind === 'notes') {
      const loc = getLesson(lessonIdFromKey(parts[2]))
      return view('notes-print', loc?.lesson.id ?? parts[2], now, loc ? [['print', loc.lesson.id, 1, 1]] : [])
    }
    if (kind === 'unit') {
      const unit = findUnit(unitIdFromKey(parts[2]))
      return view('unit-print', unit?.id ?? parts[2], now, unit ? [['print', unit.id, 2, 1]] : [])
    }
  }
  return view('not-found', trimmed, now)
}

/** Hosts that mean a search engine, social media or a school tool. Only the class is ever sent. */
const SCHOOL = [
  /^classroom\.google\./,
  /^(docs|drive|sites|forms)\.google\./,
  /(^|\.)instructure\.com$/,
  /(^|\.)brightspace\.com$/,
  /(^|\.)d2l\.com$/,
  /(^|\.)desire2learn\.com$/,
  /(^|\.)schoology\.com$/,
  /(^|\.)moodle/,
  /(^|\.)edsby\.com$/,
  /^teams\.(microsoft|live)\.com$/,
  /(^|\.)sharepoint\.com$/,
  /(^|\.)office\.com$/,
  /(^|\.)onenote\.com$/,
  /(^|\.)padlet\.com$/,
]
const SEARCH = [/(^|\.)(google|bing|yahoo|duckduckgo|ecosia|baidu|yandex|startpage|qwant|kagi|naver)\./, /^search\.brave\.com$/, /googlequicksearchbox/]
const SOCIAL = [
  /(^|\.)(facebook|instagram|twitter|reddit|tiktok|youtube|discord|snapchat|linkedin|pinterest|whatsapp|tumblr|threads)\./,
  /^t\.co$/,
  /^x\.com$/,
  /^youtu\.be$/,
  /^bsky\.app$/,
  /^discord\.gg$/,
]

/** Where a tab came from, from `document.referrer`: direct (none, or this site), search, social, school or other. */
export function sourceOf(referrer: string, ownHost: string): Source {
  if (!referrer) return 'direct'
  let host: string
  try {
    host = new URL(referrer).hostname.toLowerCase()
  } catch {
    return 'other'
  }
  if (!host || host === ownHost.toLowerCase()) return 'direct'
  if (SCHOOL.some((re) => re.test(host))) return 'school'
  if (SEARCH.some((re) => re.test(host))) return 'search'
  if (SOCIAL.some((re) => re.test(host))) return 'social'
  return 'other'
}

/** Phone, tablet or desktop: a touch screen whose short side is under 600 px is a phone. */
export function deviceOf(env: { coarsePointer: boolean; shortSide: number; mobileHint?: boolean }): Device {
  if (env.mobileHint === true) return 'phone'
  if (!env.coarsePointer) return 'desktop'
  return env.shortSide > 0 && env.shortSide < 600 ? 'phone' : 'tablet'
}
