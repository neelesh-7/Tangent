import type { ReactNode } from 'react'
import { highlight, type SearchHit } from '../../lib/search'
import { Badge } from '../ui/Badge'
import { cx } from '../ui/cx'
import { BookIcon, LayersIcon, PencilIcon, PlayIcon, type IconComponent } from '../ui/Icon'

/** `text` with the query's matches wrapped in <mark>. */
export function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((seg, i) =>
        seg.hit ? (
          <mark key={i} className="search-hit">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  )
}

const KIND_ICON: Record<SearchHit['doc']['kind'], IconComponent> = {
  lesson: BookIcon,
  unit: LayersIcon,
  moment: PlayIcon,
  skill: PencilIcon,
}

const KIND_LABEL: Record<SearchHit['doc']['kind'], string> = {
  lesson: 'Lesson',
  unit: 'Unit',
  moment: 'Video moment',
  skill: 'Skill practice',
}

/** The inside of one result: icon, highlighted title, badges, context and snippet. */
export function SearchResultBody({ hit, query, compact = false, trailing }: { hit: SearchHit; query: string; compact?: boolean; trailing?: ReactNode }) {
  const { doc } = hit
  const Icon = KIND_ICON[doc.kind]
  return (
    <span className="flex w-full min-w-0 items-start gap-3">
      <span
        className={cx(
          'mt-0.5 grid shrink-0 place-items-center rounded-lg',
          compact ? 'size-8' : 'size-9',
          doc.comingSoon ? 'bg-surface-2 text-faint' : 'bg-brand-50 text-brand-ink',
        )}
      >
        <Icon size={compact ? 15 : 16} className={doc.kind === 'moment' ? 'ml-0.5' : undefined} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cx('font-semibold leading-snug', doc.comingSoon ? 'text-muted' : 'text-ink')}>
            <span className="sr-only">{KIND_LABEL[doc.kind]}: </span>
            <Highlighted text={doc.title} query={query} />
          </span>
          {doc.comingSoon ? (
            <Badge tone="outline" size="sm">
              {doc.kind === 'unit' && doc.context === 'Coming later' ? 'Coming later' : 'Coming soon'}
            </Badge>
          ) : null}
          {doc.extension ? (
            <Badge tone="neutral" size="sm">
              Extension
            </Badge>
          ) : null}
        </span>
        <span className="mt-0.5 block text-xs font-medium text-muted">{doc.context}</span>
        {!compact && hit.snippet ? (
          <span className="mt-1 block text-sm leading-relaxed text-muted">
            <Highlighted text={hit.snippet} query={query} />
          </span>
        ) : null}
      </span>
      {trailing}
    </span>
  )
}
