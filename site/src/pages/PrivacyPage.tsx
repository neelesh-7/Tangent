// /privacy: what Tangent keeps, where, and for how long. The facts behind each line:
// the 30-day cookie (server/auth.ts SESSION_TTL_MS), Google Fonts (index.html), the nightly
// backups (server/README.md, scripts/backup-db.ts), the anonymous counts (lib/stats: what a count
// can say is every key and bucket in contract.ts METRICS: "which kind of question" is a `skill` key,
// a question generator's id, and "the level reached" its `mastery` bucket, which lib/stats/derive.ts
// still sends; the 2-minute "beat" is in server memory
// only, server/stats.ts), account facts (server/accountFacts.ts: built from saved progress whatever
// the switch or GPC say), the hiding of small score and level spreads (adminAnalytics.ts MIN_CELL) and
// deleting an account (the button on /account; server/auth.ts /auth/delete-account, which leaves the
// backups alone until they rotate out). The review preview's hosting: scripts/publish-preview.sh.
//
// The new look (docs/REDESIGN.md section 6): a page title in the large size over the 3D ring (the
// quiet preset, dimmed so white text keeps 4.5:1 over every cover, stageContrast.test.ts), then each
// part as a SideSection row, its heading a section title in the medium size (owner, Nov 28): in the
// left column with the text beside it in a reading measure from 85rem, above the text below that.
// All text here is white (text-ink): the dark theme's muted grey is not checked against the covers.
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '../components/home/home.css'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { SideSection } from '../components/progress/PageSections'
import { inlineLinkClass } from '../components/progress/pageStyles'
import { STAGE_PRESETS, useStagePage } from '../components/stage'
import { PageHeader } from '../components/ui/PageHeader'
import { API_ORIGIN, CONTACT, FEATURES, STATIC_SITE } from '../config'
import { useStaggerIn } from '../lib/motion'

/*
 * Which build this is, fixed when it is built, so each build shows one fixed text. The live site
 * (scripts/deploy-pages.mjs: VITE_STATIC_SITE=1 with VITE_API_ORIGIN) is on GitHub Pages and talks
 * to Tangent's server, whose database is backed up; so do dev and a self-hosted build (the API is
 * their own origin). The review preview (scripts/publish-preview.sh: VITE_STATIC_SITE=1, no API
 * origin, VITE_PREVIEW=1) is served from Tangent's own server, plays the live site's lesson videos
 * and talks to no server, so nothing of it is in the backups.
 */
/** The build talks to Tangent's server (this origin, or API_ORIGIN on the static site). */
const HAS_SERVER = !STATIC_SITE || API_ORIGIN !== ''
/** A review preview build (VITE_PREVIEW=1, as in components/home/quoteRule.ts), never the live site. */
const PREVIEW_BUILD = typeof import.meta.env !== 'undefined' && import.meta.env.VITE_PREVIEW === '1'

const PAGE_TITLE_ID = 'privacy-title'
const linkClass = inlineLinkClass

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SideSection title={title} bodyClassName="max-w-[65ch] space-y-4 text-body leading-[1.55] text-ink">
      {children}
    </SideSection>
  )
}

function Contact({ children }: { children: ReactNode }) {
  return CONTACT.email ? (
    <a className={linkClass} href={`mailto:${CONTACT.email}`}>
      {children}
    </a>
  ) : (
    <>{children}</>
  )
}

export default function PrivacyPage() {
  useDocumentTitle('Privacy')
  useStagePage(STAGE_PRESETS.quiet)
  // the parts come in one after another as they scroll in (at once with motion reduced)
  const partsRef = useRef<HTMLDivElement>(null)
  useStaggerIn(partsRef)
  const settings = (
    <Link to="/settings" className={linkClass}>
      Settings
    </Link>
  )
  return (
    <Container className="tg-ring-text pb-[calc(3rem+4vw)]">
      <PageHeader
        title="Privacy"
        titleId={PAGE_TITLE_ID}
        description={<p className="text-ink">Tangent is free and works without an account. This page says what is kept, where, and for how long.</p>}
      />

      <div ref={partsRef} className="mt-[calc(1rem+1vw)] border-b border-line">
        <Parts settings={settings} />
      </div>
    </Container>
  )
}

/** The parts of the page, in order, each a row (the stagger above brings them in one by one). */
function Parts({ settings }: { settings: ReactNode }) {
  return (
    <>
      <Section title="In this browser">
        <p>Your progress, notes and settings are saved in this browser. Reset in {settings} deletes them.</p>
      </Section>

      {FEATURES.stats ? (
        <Section title="Anonymous counts">
          <p>
            To see which lessons help, this browser sends counts like ‘a video was played’, ‘question 4 of a practice set was answered’ or ‘a unit
            test was handed in’. Along with what happened, a count can say:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>the kind of page, the lesson, unit or course, and which kind of question</li>
            <li>how far you got: how much of a video was played, how many questions were answered, how much of a test was done</li>
            <li>
              for a question: its difficulty, whether the first try was right, how long it took, whether it was left blank or a hint was used, and
              which common mistake it matched
            </li>
            <li>a score, rounded down to a band like 70 to 79%, or the level reached on one kind of question</li>
            <li>
              the kind of device (phone, tablet or computer), the kind of site you came from (a search engine, social media or a school tool, never
              its address), the hour of day, roughly how long since your last visit, and whether this browser is signed in
            </li>
          </ul>
          <p>
            A count never has what you typed, your notes, a name, a username, an ID or a cookie, and Tangent doesn’t store IP addresses. While a
            page is open, this browser also says every 2 minutes which kind of page it is, to show how many people are on the site now. That is
            kept in memory for about 15 minutes and never saved. This browser remembers what it already counted, so things like a finished video are
            counted once. The server keeps daily totals for 13 months, plus running totals.
          </p>
          <p>
            You can turn these counts off in {settings}, and if your browser sends Global Privacy Control or Do Not Track, they are never sent.
            {FEATURES.accounts ? (
              <>
                {' '}
                That covers this browser’s anonymous counts only. If you’re signed in, your saved progress is still counted, without your username,
                in site-wide totals. To stop new progress from being counted, sign out. It then stays only in this browser.
              </>
            ) : null}
          </p>
        </Section>
      ) : null}

      {FEATURES.accounts ? (
        <Section title="If you make an account">
          <p>
            Tangent keeps your username, a scrambled form of your password (never the password itself) and your saved progress, so it syncs
            between your devices. A cookie keeps you signed in for up to 30 days. Your saved progress is also counted, without your username, in
            site-wide totals, like how many accounts finished a unit test. The admin dashboard shows totals, never names, usernames or a list of
            people. Score and level figures that cover fewer than 5 accounts are hidden.
          </p>
          <p>
            To delete your account, sign in and choose Delete account on your{' '}
            <Link to="/account" className={linkClass}>
              Account page
            </Link>
            . That deletes your username and saved progress from the server right away, and it can’t be undone. Progress in this browser stays.
            The nightly backups made before then still have a copy until they are replaced.
          </p>
        </Section>
      ) : null}

      <Section title="Other services">
        {PREVIEW_BUILD ? (
          <p>
            This review copy of the site is hosted on Tangent’s own server, its lesson videos come from the main site on GitHub Pages, and its
            fonts come from Google Fonts. Like any web host, each one sees your IP address when your browser loads something from it. Tangent has
            no ads and no trackers, and shares nothing with anyone.
          </p>
        ) : (
          <p>
            The site is hosted on GitHub Pages and its fonts come from Google Fonts. Like any web host, they see your IP address when your browser
            loads the site. Tangent has no ads and no trackers, and shares nothing with anyone.
          </p>
        )}
      </Section>

      {HAS_SERVER ? (
        <Section title="Backups">
          <p>
            The server’s database is backed up every night. The server keeps the last 14 copies, and the newest copy is also kept on a private
            computer.
          </p>
        </Section>
      ) : null}

      {CONTACT.email ? (
        <Section title="Questions">
          <p>
            Questions about any of this? <Contact>{CONTACT.label}</Contact>.
          </p>
        </Section>
      ) : null}
    </>
  )
}
