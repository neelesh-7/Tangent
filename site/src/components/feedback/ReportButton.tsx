// CONTRACT (WP5): anonymous "Report a mistake" — no account, no email.
export interface ReportContext {
  /** where the report came from */
  kind: 'problem' | 'lesson' | 'site'
  lessonId?: string
  skillId?: string
  seed?: number
  difficulty?: number
  /** current URL path */
  path?: string
}

export function ReportButton(_props: { context: ReportContext; variant?: 'link' | 'button'; className?: string }) {
  return null
}
