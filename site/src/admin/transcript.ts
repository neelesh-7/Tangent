/**
 * The review transcript, built from the job's captions file (outputs/captions.vtt) with the same
 * reader and sentence grouping as the lesson page's transcript (components/lesson/vtt.ts).
 */
import { parseVtt, rowIndexAt, transcriptRows, type TranscriptRow } from '../components/lesson/vtt'

export type { TranscriptRow }
export { rowIndexAt }

/** Readable rows (a sentence or two each, with the time it starts) from a WebVTT file. Never throws. */
export function transcriptFromVtt(vtt: string): TranscriptRow[] {
  return transcriptRows(parseVtt(vtt))
}
