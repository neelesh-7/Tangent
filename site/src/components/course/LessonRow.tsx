import { Badge } from '../ui/Badge'

/** Shown on lessons beyond the 2007 Ontario expectations that the class still teaches and tests. */
export const EXTENSION_HINT = 'Beyond the Ontario curriculum expectations, but taught and tested in class'

/** The "Extension" badge on a lesson's row and page; its title says what it means. */
export function ExtensionBadge() {
  return (
    <Badge tone="neutral" size="sm" title={EXTENSION_HINT}>
      Extension
    </Badge>
  )
}
