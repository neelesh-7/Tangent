// /settings — on-device settings; every control works without an account (owned by WP4).
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { FEATURES, STATIC_SITE } from '../config'
import { ChangePasswordForm } from '../components/account/ChangePasswordForm'
import { SIGNED_OUT_MESSAGE } from '../components/account/copy'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { Breadcrumb } from '../components/layout/Breadcrumb'
import { Container } from '../components/layout/Container'
import { PROGRESS_CRUMB } from '../components/layout/crumbs'
import { useThemePreference, type ThemePreference } from '../components/layout/theme'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { DataControls } from '../components/progress/DataControls'
import { LogOutIcon } from '../components/progress/icons'
import { ChoiceGroup, SwitchRow, type Choice } from '../components/progress/SettingControls'
import { buttonClass, cardClass, cx, sectionTitleClass } from '../components/progress/styles'
import { PLAYBACK_RATES, loadCaptions, loadQuality, loadRate, saveCaptions, saveQuality, saveRate, type PlaybackRate } from '../components/video/prefs'
import type { QualityPref } from '../components/video/quality'
import { useAccount } from '../lib/progress/account'
import { setMotionPreference, useMotionPreference, type MotionPreference } from '../lib/progress/preferences'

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
    <Container size="narrow" className="pt-4 sm:pt-6">
      <Breadcrumb items={[PROGRESS_CRUMB, { label: 'Settings' }]} />
      <h1 id={PAGE_TITLE_ID} tabIndex={-1} className="mt-3 text-4xl leading-[1.05] font-extrabold text-ink outline-none sm:text-5xl">
        Settings
      </h1>

      <DisplaySettings />
      <VideoSettings />

      <Section title="Your data">
        <DataControls afterReset={() => document.getElementById(PAGE_TITLE_ID)} />
      </Section>

      {FEATURES.accounts ? <AccountSettings /> : null}

      <Toaster />
    </Container>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className={sectionTitleClass}>
        {title}
      </h2>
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
        <ChoiceGroup legend="Theme" value={theme} choices={THEME_CHOICES} onChange={setTheme} />
        <ChoiceGroup legend="Reduce motion" value={motion} choices={MOTION_CHOICES} onChange={setMotionPreference} />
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
    <Section title="Video">
      <div className={cx(cardClass, 'space-y-6 p-5 sm:p-6')}>
        <SwitchRow
          label="Captions on by default"
          checked={captions}
          onChange={(on) => {
            setCaptions(on)
            saveCaptions(on)
          }}
        />
        {/* the static site publishes only the 720p files, so there is nothing to choose there */}
        {STATIC_SITE ? null : (
          <ChoiceGroup
            legend="Video quality"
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

function AccountSettings() {
  const { account, status, signOut } = useAccount()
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

  // signed out: nothing here — "Sign in" is in the header on every page
  if (!account) return null

  async function onSignOut() {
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
