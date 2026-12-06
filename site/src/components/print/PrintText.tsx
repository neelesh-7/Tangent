import { ContentText } from '../lesson/ContentText'

/**
 * Content text on a printable (a lesson's goals, its summary), drawn as on the lesson page
 * (ContentText): $maths$ through MathText, and typed powers raised ("xe^(2x)" prints as xe²ˣ, not
 * with the caret).
 */
export function PrintText({ source }: { source: string }) {
  return <ContentText source={source} />
}
