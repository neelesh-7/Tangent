// /privacy: what Tangent keeps, where, and for how long. The facts behind each line:
// the 30-day cookie (server/auth.ts SESSION_TTL_MS), Google Fonts (index.html), the nightly
// backups (server/README.md, scripts/backup-db.ts), the anonymous counts (lib/stats: what a count
// can say is every key and bucket in contract.ts METRICS; the 2-minute "beat" is in server memory
// only, server/stats.ts), account facts (server/accountFacts.ts: built from saved progress whatever
// the switch or GPC say), the hiding of small score and level spreads (adminAnalytics.ts MIN_CELL) and
// deleting an account (the button on /account; server/auth.ts /auth/delete-account, which leaves the
// backups alone until they rotate out).
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Container } from '../components/layout/Container'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { sectionTitleClass } from '../components/progress/styles'
import { CONTACT, FEATURES } from '../config'

const PAGE_TITLE_ID = 'privacy-title'
const linkClass = 'font-semibold text-brand-ink underline-offset-2 hover:underline'

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className={sectionTitleClass}>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed text-ink">{children}</div>
    </section>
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
  const settings = (
    <Link to="/settings" className={linkClass}>
      Settings
    </Link>
  )
  return (
    <Container size="narrow" className="pt-8 pb-16 sm:pt-12">
      <header className="motion-safe:animate-rise">
        <h1 id={PAGE_TITLE_ID} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
          Privacy
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Tangent is free and works without an account. This page says what is kept, where, and for how long.
        </p>
      </header>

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
            <li>the kind of page, and the lesson, unit or skill</li>
            <li>how far you got: how much of a video was played, how many questions were answered, how much of a test was done</li>
            <li>
              for a question: its difficulty, whether the first try was right, how long it took, whether it was left blank or a hint was used, and
              which common mistake it matched
            </li>
            <li>a score, rounded down to a band like 70 to 79%, or the level reached in a skill</li>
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
        <p>
          The site is hosted on GitHub Pages and its fonts come from Google Fonts. Like any web host, they see your IP address when your browser
          loads the site. Tangent has no ads and no trackers, and shares nothing with anyone.
        </p>
      </Section>

      <Section title="Backups">
        <p>
          The server’s database is backed up every night. The server keeps the last 14 copies, and the newest copy is also kept on a private
          computer.
        </p>
      </Section>

      {CONTACT.email ? (
        <Section title="Questions">
          <p>
            Questions about any of this? <Contact>{CONTACT.label}</Contact>.
          </p>
        </Section>
      ) : null}
    </Container>
  )
}
