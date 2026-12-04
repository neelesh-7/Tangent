import { useId, useRef } from 'react'
import { STAGE_PRESETS, useStageSection } from '../stage'
import { Button } from '../ui/Button'
import { ArrowRightIcon, UserIcon } from '../ui/Icon'

/**
 * The optional account, offered once at the end of the page (only when accounts are on): one row
 * between two lines, the icon in the label column, the button in the arrow column. It sets its own
 * ring setting, like imdday's last section above its footer: greyscale plates hanging along the
 * top of the screen (STAGE_PRESETS.plates), dim, with no labels and no card opening.
 */
export function AccountStrip() {
  const titleId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  useStageSection(sectionRef, STAGE_PRESETS.plates)
  return (
    <section ref={sectionRef} aria-labelledby={titleId} className="tg-home-pad pt-[calc(2.5rem+3vw)] pb-[calc(3rem+4vw)]">
      <div className="grid-row-cols items-start border-y border-line py-row-pad max-md:grid-cols-[var(--left-col)_minmax(0,1fr)]">
        <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border border-line text-ink">
          <UserIcon size={22} />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-medium text-ink">
            Want your progress on your phone too?
          </h2>
          <p className="mt-3 max-w-[40rem] text-body text-ink">
            It already saves in this browser. Choose a username and password (no email needed) and it will sync
            everywhere you sign in.
          </p>
        </div>
        <div className="col-start-2 mt-5 md:col-start-3 md:mt-0 md:self-center">
          <Button to="/account" variant="secondary" trailing={<ArrowRightIcon size={16} />} className="whitespace-nowrap">
            Save my progress
          </Button>
        </div>
      </div>
    </section>
  )
}
