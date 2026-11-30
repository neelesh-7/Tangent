/** Dev only: the page the kit gallery (kit.tsx) renders. */
import { useState, type ReactNode } from 'react'
import { setMotionPreference, useMotionPreference } from '../../../lib/progress/preferences'
import { useThemePreference } from '../../layout/theme'
import { buttonClass, cardClass, inputClass, sectionTitleClass, tintedCardClass, type ButtonTone } from '../../progress/styles'
import { Badge, type BadgeTone } from '../Badge'
import { Button } from '../Button'
import type { ButtonSize, ButtonVariant } from '../buttonClasses'
import { Card } from '../Card'
import { Columns } from '../Columns'
import { cx } from '../cx'
import { Dialog } from '../Dialog'
import { EmptyState } from '../EmptyState'
import { ArrowRightIcon, BookIcon, CheckIcon, GaugeIcon, PencilIcon, PlayIcon, SearchIcon, XIcon } from '../Icon'
import { PageHeader } from '../PageHeader'
import { ProgressRing } from '../ProgressRing'
import { SelectMenu } from '../SelectMenu'
import { Skeleton } from '../Skeleton'
import { Tabs } from '../Tabs'
import { Tooltip } from '../Tooltip'

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-outline', 'accent']
const SIZES: ButtonSize[] = ['sm', 'md', 'lg']
const TONES: ButtonTone[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-outline']
const BADGES: BadgeTone[] = ['neutral', 'brand', 'accent', 'success', 'danger', 'warning', 'outline']

/** The backgrounds a kit piece can sit on, to check each look and its focus ring against all of them. */
const BACKDROPS = [
  { name: 'canvas', className: 'bg-canvas' },
  { name: 'surface', className: 'bg-surface border border-line' },
  { name: 'surface-2', className: 'bg-surface-2 border border-line' },
  { name: 'brand-50 tint', className: 'bg-brand-50 border border-brand-200' },
] as const

const chip = 'rounded-full border border-field px-3 py-1.5 text-sm text-ink hover:bg-surface-2 aria-pressed:bg-ink aria-pressed:text-canvas'

function Controls() {
  const [theme, setTheme] = useThemePreference()
  const motion = useMotionPreference()
  return (
    <div className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b border-line bg-canvas px-pad py-3" data-stage-ignore>
      <span className="mr-2 text-sm text-muted">Kit gallery</span>
      {(['system', 'light', 'dark'] as const).map((t) => (
        <button key={t} type="button" className={chip} aria-pressed={theme === t} onClick={() => setTheme(t)}>
          {t === 'light' ? 'grey' : t === 'dark' ? 'graphite' : 'system'}
        </button>
      ))}
      <button type="button" className={chip} aria-pressed={motion === 'reduce'} onClick={() => setMotionPreference(motion === 'reduce' ? 'system' : 'reduce')}>
        Reduce motion
      </button>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line px-pad py-row-pad">
      <h2 id={id} className="text-medium text-ink">
        {title}
      </h2>
      <div className="mt-8 space-y-8">{children}</div>
    </section>
  )
}

function Backdrop({ name, className, children }: { name: string; className: string; children: ReactNode }) {
  return (
    <div className={cx('rounded-card p-4 sm:p-6', className)}>
      <p className="mb-4 text-sm text-muted">On {name}</p>
      {children}
    </div>
  )
}

function ButtonsOn() {
  return (
    <div className="space-y-4">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-3">
          <span className="w-32 text-sm text-muted">{variant}</span>
          {SIZES.map((size) => (
            <Button key={size} variant={variant} size={size}>
              {size === 'sm' ? 'Small' : size === 'md' ? 'Start learning' : 'Watch lesson'}
            </Button>
          ))}
          <Button variant={variant} size="icon" aria-label="Play">
            <PlayIcon size={18} />
          </Button>
          <Button variant={variant} size="icon-sm" aria-label="Edit">
            <PencilIcon size={16} />
          </Button>
          <Button variant={variant} disabled>
            Disabled
          </Button>
        </div>
      ))}
    </div>
  )
}

function DialogDemo() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open a dialog
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Start the unit test?"
        description="You have 75 minutes. The timer keeps going if you leave the page."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Not now
            </Button>
            <Button onClick={() => setOpen(false)}>Start the test</Button>
          </>
        }
      >
        <p className="text-body text-muted">Questions cover every lesson in the unit. You can flag a question and come back to it before you hand the test in.</p>
      </Dialog>
    </>
  )
}

function MenuDemo() {
  const [speed, setSpeed] = useState(1)
  const options = [0.75, 1, 1.25, 1.5].map((v) => ({ value: v, label: `${v}x` }))
  return (
    <div className="flex flex-wrap items-start gap-6">
      <SelectMenu
        triggerLabel={`Speed: ${speed}x`}
        trigger={<span className="inline-flex items-center gap-2">Speed: {speed}x</span>}
        triggerClassName={buttonClass('secondary', 'sm')}
        menuLabel="Playback speed"
        options={options}
        value={speed}
        onChange={setSpeed}
        placement="bottom-start"
      />
      <div className="rounded-card bg-black p-3">
        <SelectMenu
          triggerLabel={`Speed on the player: ${speed}x`}
          trigger={<GaugeIcon size={20} />}
          triggerClassName="grid size-11 place-items-center rounded-full text-white hover:bg-white/10"
          menuLabel="Speed"
          options={options}
          value={speed}
          onChange={setSpeed}
          surface="dark"
          placement="bottom-start"
        />
      </div>
    </div>
  )
}

export function KitGallery() {
  const [tab, setTab] = useState('overview')
  return (
    <>
      <Controls />
      <main className="pb-24">
        <div className="px-pad">
          <PageHeader
            eyebrow="Lesson 1.5"
            title="The derivative from first principles"
            description="Find the slope of a curve at a point by shrinking a secant line until it becomes the tangent."
            actions={
              <>
                <Button trailing={<ArrowRightIcon size={18} />}>Watch lesson</Button>
                <Button variant="secondary">Practice</Button>
                <Button variant="ghost">Printables</Button>
              </>
            }
          />
          <PageHeader level={2} title="Your progress" description="Everything here stays on this device unless you sign in." descriptionSize="medium" />
          <PageHeader level={2} eyebrow="Unit 2" title="Derivatives" reveal={false}>
            <div className="flex flex-wrap gap-2">
              <Badge tone="outline">9 lessons</Badge>
              <Badge tone="success" icon={<CheckIcon size={12} />}>
                3 complete
              </Badge>
            </div>
          </PageHeader>
          <PageHeader level={2} eyebrow="Unit 3" title="Derivatives of Exponential & Logarithmic Functions" titleSize="large" description="A long unit title: the large size at every width, in balanced lines." reveal={false} />
        </div>

        <Section id="kit-buttons" title="Buttons">
          {BACKDROPS.map((b) => (
            <Backdrop key={b.name} name={b.name} className={b.className}>
              <ButtonsOn />
            </Backdrop>
          ))}
          <div className="rounded-card bg-white p-4 sm:p-6">
            <p className="mb-4 text-sm text-on-mark">On the white footer (tab here to check the focus ring)</p>
            <div className="flex flex-wrap gap-3">
              <Button>Start learning</Button>
              <Button variant="danger">Delete</Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button loading>Saving</Button>
            <Button to="/units" variant="secondary" trailing={<ArrowRightIcon size={18} />}>
              A router link
            </Button>
            <Button href="#kit-cards" variant="ghost">
              A plain link
            </Button>
            <Button variant="secondary" leading={<BookIcon size={18} />}>
              With an icon
            </Button>
          </div>
          <div className="max-w-xs">
            <Button wrap block trailing={<ArrowRightIcon size={18} />}>
              Up next: Practice · The Derivative from First Principles
            </Button>
          </div>
        </Section>

        <Section id="kit-styles" title="progress/styles">
          {BACKDROPS.slice(0, 3).map((b) => (
            <Backdrop key={b.name} name={b.name} className={b.className}>
              <div className="space-y-3">
                {TONES.map((tone) => (
                  <div key={tone} className="flex flex-wrap items-center gap-3">
                    <span className="w-32 text-sm text-muted">{tone}</span>
                    <button type="button" className={buttonClass(tone, 'sm')}>
                      Small
                    </button>
                    <button type="button" className={buttonClass(tone, 'md')}>
                      Delete my account
                    </button>
                    <button type="button" className={buttonClass(tone, 'md')} disabled>
                      Disabled
                    </button>
                  </div>
                ))}
              </div>
            </Backdrop>
          ))}
          <div className="grid gap-4 md:grid-cols-3">
            <div className={cx(cardClass, 'p-5')}>
              <h3 className={sectionTitleClass}>cardClass</h3>
              <p className="mt-2 text-body text-muted">A flat panel with a line border.</p>
            </div>
            <div className={cx(tintedCardClass('brand'), 'p-5')}>
              <h3 className={sectionTitleClass}>Tinted brand</h3>
              <p className="mt-2 text-body text-muted">The selected tint.</p>
            </div>
            <div className={cx(tintedCardClass('accent'), 'p-5')}>
              <h3 className={sectionTitleClass}>Tinted accent</h3>
              <p className="mt-2 text-body text-muted">The accent tint.</p>
            </div>
          </div>
          <div className="grid max-w-xl gap-4">
            <label className="grid gap-2 text-sm text-ink">
              Email
              <input className={inputClass} type="email" placeholder="you@example.com" />
            </label>
            <label className="grid gap-2 text-sm text-ink">
              Password (invalid)
              <input className={inputClass} type="password" aria-invalid="true" defaultValue="short" />
            </label>
          </div>
        </Section>

        <Section id="kit-cards" title="Cards">
          <div className="grid gap-4 md:grid-cols-3">
            {(['raised', 'flat', 'muted'] as const).map((tone) => (
              <Card key={tone} tone={tone}>
                <h3 className="text-medium text-ink">{tone}</h3>
                <p className="mt-2 text-body text-muted">A card on the page, tone {tone}.</p>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card interactive>
              <h3 className="text-medium text-ink">
                <a href="#kit-cards" className="after:absolute after:inset-0 after:rounded-card">
                  Interactive card
                </a>
              </h3>
              <p className="mt-2 text-body text-muted">Hover or tab to the link: the border and the tint answer, nothing lifts.</p>
            </Card>
            <Card padding="lg" tone="muted">
              <p className="text-body text-muted">Large padding, muted.</p>
            </Card>
          </div>
        </Section>

        <Section id="kit-badges" title="Badges">
          {BACKDROPS.slice(0, 3).map((b) => (
            <Backdrop key={b.name} name={b.name} className={b.className}>
              {(['md', 'sm'] as const).map((size) => (
                <div key={size} className="mb-3 flex flex-wrap gap-2">
                  {BADGES.map((tone) => (
                    <Badge key={tone} tone={tone} size={size}>
                      {tone === 'neutral' ? 'Extension' : tone === 'success' ? 'Best 90%' : tone === 'danger' ? 'Not yet' : tone === 'warning' ? 'Review due' : tone}
                    </Badge>
                  ))}
                </div>
              ))}
            </Backdrop>
          ))}
        </Section>

        <Section id="kit-tabs" title="Tabs">
          <Tabs
            label="Line tabs"
            variant="underline"
            value={tab}
            onValueChange={setTab}
            tabs={[
              { id: 'overview', label: 'Overview', panel: <p className="text-body text-muted">The overview panel.</p> },
              { id: 'activity', label: 'Activity', panel: <p className="text-body text-muted">The activity panel.</p> },
              { id: 'mistakes', label: 'Mistakes', badge: <Badge size="sm">4</Badge>, panel: <p className="text-body text-muted">The mistakes panel.</p> },
            ]}
          />
          <Tabs
            label="Pill tabs"
            tabs={[
              { id: 'signin', label: 'Sign in', panel: <p className="text-body text-muted">Sign in panel.</p> },
              { id: 'create', label: 'Create account', panel: <p className="text-body text-muted">Create account panel.</p> },
            ]}
          />
        </Section>

        <Section id="kit-overlays" title="Dialog, menu and tooltip">
          <DialogDemo />
          <MenuDemo />
          <div className="flex flex-wrap gap-6 pt-10">
            <Tooltip content="Search the transcript">
              <button type="button" aria-label="Search" className={buttonClass('secondary', 'sm')}>
                <SearchIcon size={16} />
              </button>
            </Tooltip>
            <Tooltip content="Closes the panel" side="bottom">
              <button type="button" aria-label="Close" className={buttonClass('ghost', 'sm')}>
                <XIcon size={16} />
              </button>
            </Tooltip>
            <Tooltip content="Beside the button" side="right">
              <button type="button" className={buttonClass('secondary', 'sm')}>
                Right
              </button>
            </Tooltip>
          </div>
        </Section>

        <Section id="kit-status" title="Empty state, skeleton and progress">
          <EmptyState
            icon={<BookIcon size={22} />}
            title="No mistakes yet"
            actions={
              <>
                <Button to="/units">Browse units</Button>
                <Button variant="secondary">Practice</Button>
              </>
            }
          >
            Questions you miss in practice show up here, so you can try them again.
          </EmptyState>
          <div className="grid max-w-md gap-3">
            <Skeleton className="h-24" />
            <Skeleton shape="text" className="w-3/4" />
            <Skeleton shape="text" className="w-1/2" />
            <Skeleton shape="circle" className="size-10" />
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <ProgressRing value={0} label="Not started" />
            <ProgressRing value={35} label="Video watched" />
            <ProgressRing value={55} tone="accent" label="Accent" />
            <ProgressRing value={85} tone="success" label="Success" />
            <ProgressRing value={72} size={96} thickness={8} tone="success" label="Score">
              <span className="text-lg">72%</span>
            </ProgressRing>
          </div>
        </Section>

        <Section id="kit-columns" title="Columns">
          <Columns
            items={[
              { title: 'Learn', body: 'Short video lessons with notes, a transcript and key steps you can jump to.', speed: 0.97 },
              { title: 'Practice', body: 'Questions with instant feedback, worked solutions and a review of what you missed.', speed: 1.03 },
            ]}
          />
          <Columns
            offset
            items={[
              { title: 'Watch', body: 'Every lesson is a short video.' },
              { title: 'Try', body: 'Practice right after each lesson.' },
              { title: 'Check', body: 'Unit tests and a practice exam.' },
            ]}
          />
        </Section>
      </main>
    </>
  )
}
