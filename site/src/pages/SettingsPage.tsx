// /settings — on-device settings; every control works without an account (owned by WP4).
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES, STATIC_SITE } from '../config'
import { ChangePasswordForm } from '../components/account/ChangePasswordForm'
import { SIGNED_OUT_MESSAGE } from '../components/account/copy'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { Container } from '../components/layout/Container'
import { useThemePreference, type ThemePreference } from '../components/layout/theme'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { DataControls } from '../components/progress/DataControls'
import { ArrowRightIcon, CloudIcon, LogOutIcon } from '../components/progress/icons'
import { ChoiceGroup, SwitchRow, type Choice } from '../components/progress/SettingControls'
import { buttonClass, cardClass, cx, sectionTitleClass } from '../components/progress/styles'
import { STREAK_RULE } from '../components/progress/streak'
import { PLAYBACK_RATES, loadCaptions, loadQuality, loadRate, saveCaptions, saveQuality, saveRate, type PlaybackRate } from '../components/video/prefs'
import type { QualityPref } from '../components/video/quality'
import { useAccount } from '../lib/progress/account'
import { setMotionPreference, setStreakHidden, useMotionPreference, useStreakHidden, type MotionPreference } from '../lib/progress/preferences'
import { canSignOut } from '../lib/signOutGuard'
import { browserAsksNotToTrack, setStatsSwitch, useStatsSwitch } from '../lib/stats/consent'

const PAGE_TITLE_ID = 'settings-title'

const THEME_CHOICES: readonly Choice<ThemePreference>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const MOTION_CHOICES: readonly Choice<MotionPreference>[] = [
  { value: 'system', label: 'Match my device' },
  { value: 'reduce', label: 'Always reduce' },
]

const QUALITY_CHOICES: readonly Choice<QualityPref>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'hd', label: 'HD (1080p)' },
  { value: 'sd', label: 'Data saver (720p)' },
]

const rateLabel = (r: number) => (r === 1 ? 'Normal (1×)' : `${r}×`)

export default function SettingsPage() {
  useDocumentTitle('Settings')
  return (
    <Container size="narrow" className="pt-8 pb-16 sm:pt-12">
      <header className="motion-safe:animate-rise">
        <h1 id={PAGE_TITLE_ID} tabIndex={-1} className="text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
          Settings
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">Settings are saved on this device. You don’t need an account for any of them.</p>
      </header>

      <DisplaySettings />
      <VideoSettings />
      <ProgressSettings />

      <Section title="Your data" description="Progress is saved in this browser automatically.">
        <DataControls afterReset={() => document.getElementById(PAGE_TITLE_ID)} />
      </Section>

      {FEATURES.stats ? <CountingSettings /> : null}

      {FEATURES.accounts ? <AccountSettings /> : null}

      <p className="mt-10 text-sm text-muted">Settings are saved on this device.</p>
      <Toaster />
    </Container>
  )
}

function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className={sectionTitleClass}>
        {title}
      </h2>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function DisplaySettings() {
  const [theme, setTheme] = useThemePreference()
  const motion = useMotionPreference()
  return (
    <Section title="Display">
      <div className={cx(cardClass, 'space-y-6 p-5 sm:p-6')}>
        <ChoiceGroup legend="Theme" description="System follows your device’s light or dark setting." value={theme} choices={THEME_CHOICES} onChange={setTheme} />
        <ChoiceGroup
          legend="Reduce motion"
          description="Turns off animations and smooth scrolling. “Match my device” follows your device’s accessibility setting."
          value={motion}
          choices={MOTION_CHOICES}
          onChange={setMotionPreference}
        />
      </div>
    </Section>
  )
}

function VideoSettings() {
  const rateId = useId()
  const [captions, setCaptions] = useState(loadCaptions)
  const [quality, setQuality] = useState<QualityPref>(loadQuality)
  const [rate, setRate] = useState<PlaybackRate>(loadRate)
  return (
    <Section title="Video" description="Defaults for every lesson video. You can still change them in the player.">
      <div className={cx(cardClass, 'space-y-6 p-5 sm:p-6')}>
        <SwitchRow
          label="Captions on by default"
          description="Show the teacher’s captions as soon as a video starts."
          checked={captions}
          onChange={(on) => {
            setCaptions(on)
            saveCaptions(on)
          }}
        />
        {/* the static site only publishes the 720p files, so there is no quality to choose there */}
        {STATIC_SITE ? null : (
          <ChoiceGroup
            legend="Video quality"
            description="Auto picks 720p on phones and slow connections, 1080p otherwise. Data saver always uses 720p."
            value={quality}
            choices={QUALITY_CHOICES}
            onChange={(q) => {
              setQuality(q)
              saveQuality(q)
            }}
          />
        )}
        <div>
          <label htmlFor={rateId} className="text-sm font-semibold text-ink">
            Default speed
          </label>
          <select
            id={rateId}
            value={rate}
            onChange={(e) => {
              const r = Number(e.target.value) as PlaybackRate
              setRate(r)
              saveRate(r)
            }}
            className="mt-2.5 block min-h-11 w-full max-w-xs appearance-auto rounded-xl border border-field bg-surface px-3.5 pr-8 text-base text-ink focus:border-brand-500 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500"
          >
            {PLAYBACK_RATES.map((r) => (
              <option key={r} value={r}>
                {rateLabel(r)}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Section>
  )
}

function ProgressSettings() {
  const hidden = useStreakHidden()
  return (
    <Section title="Progress">
      <div className={cx(cardClass, 'p-5 sm:p-6')}>
        <SwitchRow
          label="Show my weekly streak"
          description={`${STREAK_RULE} It only appears once you’ve earned one, and never sends reminders.`}
          checked={!hidden}
          onChange={(on) => setStreakHidden(!on)}
        />
      </div>
    </Section>
  )
}

/**
 * The anonymous counts switch (lib/stats/consent.ts). Under GPC or Do Not Track it stays off and can't be turned on.
 * Neither stops account facts (server/accountFacts.ts, built from saved progress), so the text says so.
 */
function CountingSettings() {
  const on = useStatsSwitch()
  const [optedOut] = useState(browserAsksNotToTrack)
  const id = useId()
  const checked = on && !optedOut
  return (
    <Section title="Anonymous counts">
      <div className={cx(cardClass, 'p-5 sm:p-6')}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <label htmlFor={id} className={cx('text-sm font-semibold', optedOut ? 'text-muted' : 'text-ink')}>
              Count this browser in Tangent’s anonymous totals
            </label>
            <p id={`${id}-desc`} className="mt-0.5 text-sm text-muted">
              Tangent counts things like how many people watched each video or handed in a unit test. A count says what happened and where, such as
              how far into a video, whether a first try was right or a score band, but never a name, a username, an ID, a cookie or what you typed.
              Turn this off to stop these counts from this browser.
            </p>
            {optedOut ? (
              <p id={`${id}-gpc`} className="mt-2 text-sm font-semibold text-ink">
                Your browser asks sites not to track it, so this browser never sends these counts.
              </p>
            ) : null}
            {FEATURES.accounts ? (
              <p id={`${id}-acct`} className="mt-2 text-sm text-muted">
                If you’re signed in, your saved progress is still counted, without your username, in site-wide totals. To stop new progress from
                being counted, sign out. It then stays only in this browser.
              </p>
            ) : null}
            <p className="mt-2 text-sm">
              <Link to="/privacy" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
                How Tangent uses data
              </Link>
            </p>
          </div>
          <span className="relative inline-flex h-11 shrink-0 items-center">
            <input
              id={id}
              type="checkbox"
              role="switch"
              checked={checked}
              disabled={optedOut}
              onChange={(e) => setStatsSwitch(e.target.checked)}
              aria-describedby={[`${id}-desc`, optedOut && `${id}-gpc`, FEATURES.accounts && `${id}-acct`].filter(Boolean).join(' ')}
              className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
            <span
              aria-hidden="true"
              className={cx(
                'inline-flex h-7 w-12 items-center rounded-full p-0.5 transition-colors motion-reduce:transition-none',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500',
                checked ? 'bg-brand-600 dark:bg-brand-400' : 'bg-line-strong',
                optedOut && 'opacity-50',
              )}
            >
              <span className={cx('size-6 rounded-full bg-surface shadow-card transition-transform motion-reduce:transition-none', checked && 'translate-x-5')} />
            </span>
          </span>
        </div>
      </div>
    </Section>
  )
}

function AccountSettings() {
  const { account, status, ready, signOut } = useAccount()
  const [changing, setChanging] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  // closing the form (done or cancelled) removes the button that was pressed: return focus to "Change password"
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (!changing && restoreFocus.current) {
      restoreFocus.current = false
      openButtonRef.current?.focus()
    }
  }, [changing])
  const closeForm = () => {
    restoreFocus.current = true
    setChanging(false)
  }

  if (!account) {
    return (
      <Section title="Account">
        <div className={cx(cardClass, 'flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6')}>
          <CloudIcon size={22} className="hidden text-muted sm:block" />
          <p className="min-w-0 flex-1 text-sm text-ink">
            {ready ? (
              <>
                <span className="font-semibold">Save your progress across devices:</span>{' '}
                <span className="text-muted">create a username and password. No email needed.</span>
              </>
            ) : (
              <span className="text-muted">Checking your account…</span>
            )}
          </p>
          <Link to="/account" className={buttonClass('secondary', 'md', 'shrink-0')}>
            Create an account or sign in
            <ArrowRightIcon size={18} />
          </Link>
        </div>
      </Section>
    )
  }

  async function onSignOut() {
    // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
    if (!canSignOut()) return
    setSigningOut(true)
    try {
      await signOut()
      showToast(SIGNED_OUT_MESSAGE, 'info')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <Section title="Account">
      <div className={cx(cardClass, 'divide-y divide-line')}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <div className="min-w-0">
            <p className="text-sm text-muted">Signed in as</p>
            <p className="truncate font-display text-xl font-semibold text-ink">{account.username}</p>
          </div>
          <SyncStatusBadge status={status} showLabel />
        </div>
        <div className="p-5 sm:p-6">
          <h3 className="font-sans text-base font-semibold tracking-normal text-ink">Change password</h3>
          {changing ? (
            <div className="mt-4 max-w-md">
              <ChangePasswordForm onDone={closeForm} autoFocus />
              <button type="button" onClick={closeForm} className={buttonClass('ghost', 'sm', 'mt-2 -ml-2')}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">You’ll need your current password. Other devices signed in to this account will be signed out.</p>
              <button ref={openButtonRef} type="button" onClick={() => setChanging(true)} className={buttonClass('secondary', 'md', 'mt-3')}>
                Change password
              </button>
            </>
          )}
        </div>
        <div className="p-5 sm:p-6">
          <button type="button" onClick={onSignOut} disabled={signingOut} className={buttonClass('secondary')}>
            <LogOutIcon />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
          <p className="mt-2 text-xs text-muted">Signing out keeps your progress on this device.</p>
        </div>
      </div>
    </Section>
  )
}
