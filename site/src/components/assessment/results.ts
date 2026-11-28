/** Helpers shared by the results screens (no components here, so fast refresh keeps working). */
import { paths } from '../course/courseHelpers'

/** "/review?lessonId=…" when every mistake is in one lesson, else "/review". */
export function reviewHref(lessonIds: readonly string[]): string {
  const unique = [...new Set(lessonIds.filter(Boolean))]
  return paths.review(unique.length === 1 ? unique[0] : undefined)
}
