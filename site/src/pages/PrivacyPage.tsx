// /privacy: what Tangent keeps, where, and for how long. The facts behind each line:
// the 30-day cookie (server/auth.ts SESSION_TTL_MS), Google Fonts (index.html), the nightly
// backups (server/README.md, scripts/backup-db.ts), the anonymous counts (lib/stats, server/stats.ts).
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
            test was handed in’. A count names only the lesson, unit or skill. It has no name, no username, no answers, no notes, no ID and no
            cookie, and Tangent doesn’t store IP addresses. This browser remembers what it already counted, so it is counted once. The server keeps
            daily totals for 13 months, plus running totals. You can turn counting off in {settings}. If your browser sends Global Privacy Control
            or Do Not Track, nothing is sent.
          </p>
        </Section>
      ) : null}

      {FEATURES.accounts ? (
        <Section title="If you make an account">
          <p>
            Tangent keeps your username, a scrambled form of your password (never the password itself) and your saved progress, so it syncs
            between your devices. A cookie keeps you signed in for up to 30 days. Your saved progress is also counted, without your username, in
            site-wide totals, like how many accounts finished a unit test. The admin dashboard shows totals only, never one person’s progress.
          </p>
          <p>
            To delete your account, <Contact>contact us</Contact>.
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
