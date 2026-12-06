// /settings: on-device settings; every control works without an account (docs/REDESIGN.md section 6:
// a page title in the large size, then each group as a SideSection row, its name in the medium size:
// in the left column from 85rem, above the group below that).
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FEATURES, STATIC_SITE } from '../config'
import { ChangePasswordForm } from '../components/account/ChangePasswordForm'
import { SIGNED_OUT_MESSAGE } from '../components/account/copy'
import { SignOutConfirm } from '../components/account/SignOutConfirm'
import { SyncStatusBadge } from '../components/account/SyncStatusBadge'
import { Toaster } from '../components/account/Toaster'
import { showToast } from '../components/account/toast'
import { useSignOutFlow } from '../components/account/useSignOutFlow'
import { Container } from '../components/layout/Container'
import { useThemePreference, type ThemePreference } from '../components/layout/theme'
import { useDocumentTitle } from '../components/layout/useDocumentTitle'
import { DataControls } from '../components/progress/DataControls'
import { ArrowRightIcon, CloudIcon, LogOutIcon } from '../components/progress/icons'
import { SideSection } from '../components/progress/PageSections'
import { focusableTitle, lineLinkClass } from '../components/progress/pageStyles'
import { ChoiceGroup, SWITCH_OFF, SwitchRow, type Choice } from '../components/progress/SettingControls'
import { buttonClass, cx, inputClass } from '../components/progress/styles'
import { STREAK_RULE } from '../components/progress/streak'
import { PageHeader } from '../components/ui/PageHeader'
import { PLAYBACK_RATES, loadCaptions, loadQuality, loadRate, saveCaptions, saveQuality, saveRate, type PlaybackRate } from '../components/video/prefs'
import type { QualityPref } from '../components/video/quality'
import { useStaggerIn } from '../lib/motion'
import { getAccountSnapshot, useAccount } from '../lib/progress/account'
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

/** The controls inside a group, one under another with a line between them. */
const STACK = 'divide-y divide-line [&>*]:py-6 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0'

export default function SettingsPage() {
  useDocumentTitle('Settings')
  // the groups come in one after another as they scroll in (at once with motion reduced)
  const groupsRef = useRef<HTMLDivElement>(null)
  useStaggerIn(groupsRef)
  return (
    <Container className="pb-[calc(3rem+4vw)]">
      <PageHeader title="Settings" titleId={PAGE_TITLE_ID} description="Settings are saved on this device. You don’t need an account for any of them." />

      <div ref={groupsRef} className="mt-[calc(1rem+1vw)] border-b border-line">
        <DisplaySettings />
        <VideoSettings />
        <ProgressSettings />

        <SideSection title="Your data" description="Progress is saved in this browser automatically.">
          <DataControls afterReset={() => focusableTitle(PAGE_TITLE_ID)} />
        </SideSection>

        {FEATURES.stats ? <CountingSettings /> : null}

        {FEATURES.accounts ? <AccountSettings /> : null}
      </div>

      <p className="mt-8 text-body text-muted">Settings are saved on this device.</p>
      <Toaster />
    </Container>
  )
}

function DisplaySettings() {
  const [theme, setTheme] = useThemePreference()
  const motion = useMotionPreference()
  return (
    <SideSection title="Display" bodyClassName={STACK}>
      <ChoiceGroup legend="Theme" description="System follows your device’s light or dark setting." value={theme} choices={THEME_CHOICES} onChange={setTheme} />
      <ChoiceGroup
        legend="Reduce motion"
        description="Turns off animations and smooth scrolling. “Match my device” follows your device’s accessibility setting."
        value={motion}
        choices={MOTION_CHOICES}
        onChange={setMotionPreference}
      />
    </SideSection>
  )
}

function VideoSettings() {
  const rateId = useId()
  const [captions, setCaptions] = useState(loadCaptions)
  const [quality, setQuality] = useState<QualityPref>(loadQuality)
  const [rate, setRate] = useState<PlaybackRate>(loadRate)
  return (
    <SideSection title="Video" description="Defaults for every lesson video. You can still change them in the player." bodyClassName={STACK}>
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
        <label htmlFor={rateId} className="block text-body font-medium text-ink">
          Default speed
        </label>
        {/* the kit's field: a white focus outline outside the border, never outline-none */}
        <select
          id={rateId}
          value={rate}
          onChange={(e) => {
            const r = Number(e.target.value) as PlaybackRate
            setRate(r)
            saveRate(r)
          }}
          className={cx(inputClass, 'mt-3 max-w-xs appearance-auto pr-8')}
        >
          {PLAYBACK_RATES.map((r) => (
            <option key={r} value={r}>
              {rateLabel(r)}
            </option>
          ))}
        </select>
      </div>
    </SideSection>
  )
}

function ProgressSettings() {
  const hidden = useStreakHidden()
  return (
    <SideSection title="Progress">
      <SwitchRow
        label="Show my weekly streak"
        description={`${STREAK_RULE} It only appears once you’ve earned one, and never sends reminders.`}
        checked={!hidden}
        onChange={(on) => setStreakHidden(!on)}
      />
    </SideSection>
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
    <SideSection title="Anonymous counts">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <label htmlFor={id} className={cx('text-body font-medium', optedOut ? 'text-muted' : 'text-ink')}>
            Count this browser in Tangent’s anonymous totals
          </label>
          <p id={`${id}-desc`} className="mt-1 max-w-[62ch] text-body text-muted">
            Tangent counts things like how many people watched each video or handed in a unit test. A count says what happened and where, such as
            how far into a video, whether a first try was right or a score band, but never a name, a username, an ID, a cookie or what you typed.
            Turn this off to stop these counts from this browser.
          </p>
          {optedOut ? (
            <p id={`${id}-gpc`} className="mt-3 max-w-[62ch] text-body font-medium text-ink">
              Your browser asks sites not to track it, so this browser never sends these counts.
            </p>
          ) : null}
          {FEATURES.accounts ? (
            <p id={`${id}-acct`} className="mt-3 max-w-[62ch] text-body text-muted">
              If you’re signed in, your saved progress is still counted, without your username, in site-wide totals. To stop new progress from
              being counted, sign out. It then stays only in this browser.
            </p>
          ) : null}
          <p className="mt-2">
            <Link to="/privacy" className={lineLinkClass}>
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
              checked ? 'bg-brand-600 dark:bg-brand-400' : SWITCH_OFF,
              optedOut && 'opacity-50',
            )}
          >
            <span className={cx('size-6 rounded-full bg-surface shadow-card ring-1 ring-field transition-transform motion-reduce:transition-none', checked && 'translate-x-5')} />
          </span>
        </span>
      </div>
    </SideSection>
  )
}

function AccountSettings() {
  const { account, status, ready, signOut } = useAccount()
  const [changing, setChanging] = useState(false)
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
  // signing out swaps this group to its signed-out view and removes "Sign out": focus its new link.
  // So does a change of password that ended the session (too many wrong tries): its form is gone too.
  const signedOutLinkRef = useRef<HTMLAnchorElement>(null)
  const focusAfterSignOut = useRef(false)
  useEffect(() => {
    if (account) return
    if (focusAfterSignOut.current || changing) {
      focusAfterSignOut.current = false
      setChanging(false)
      signedOutLinkRef.current?.focus()
    }
  }, [account, changing])
  // the final upload first; when it didn't reach the account, the question (SignOutConfirm)
  async function finishSignOut() {
    // an admin upload still running in this tab asks first and pauses (lib/signOutGuard.ts)
    if (!canSignOut()) return
    focusAfterSignOut.current = true
    try {
      await signOut()
      showToast(SIGNED_OUT_MESSAGE, 'info')
    } finally {
      // a sign-out that never ended the session must not move focus on a later one from elsewhere
      if (getAccountSnapshot().account) focusAfterSignOut.current = false
    }
  }
  const signOutFlow = useSignOutFlow(finishSignOut)
  const signingOut = signOutFlow.busy

  if (!account) {
    return (
      <SideSection title="Account">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span aria-hidden="true" className="hidden size-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink sm:grid">
              <CloudIcon size={20} />
            </span>
            <p className="min-w-0 max-w-[52ch] self-center text-body text-ink">
              {ready ? (
                <>
                  <span className="font-medium">Save your progress across devices:</span>{' '}
                  <span className="text-muted">create a username and password. No email needed.</span>
                </>
              ) : (
                <span className="text-muted">Checking your account…</span>
              )}
            </p>
          </div>
          <Link ref={signedOutLinkRef} to="/account" className={buttonClass('secondary', 'md', 'shrink-0 self-start sm:self-auto')}>
            Create an account or sign in
            <ArrowRightIcon size={18} />
          </Link>
        </div>
      </SideSection>
    )
  }

  return (
    <SideSection title="Account" bodyClassName={STACK}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-body text-muted">Signed in as</p>
          <p className="truncate text-medium text-ink">{account.username}</p>
        </div>
        <SyncStatusBadge status={status} showLabel className="min-h-11" />
      </div>
      <div>
        <h3 className="text-body font-medium text-ink">Change password</h3>
        {changing ? (
          <div className="mt-5 max-w-md">
            <ChangePasswordForm onDone={closeForm} autoFocus />
            <button type="button" onClick={closeForm} className={buttonClass('ghost', 'md', 'mt-3 -ml-2.5')}>
              Cancel
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 max-w-[62ch] text-body text-muted">You’ll need your current password. Other devices signed in to this account will be signed out.</p>
            <button ref={openButtonRef} type="button" onClick={() => setChanging(true)} className={buttonClass('secondary', 'md', 'mt-4')}>
              Change password
            </button>
          </>
        )}
      </div>
      <div>
        {/* aria-disabled while it works, not disabled, so focus stays on it (the question gives it back) */}
        <button type="button" onClick={signOutFlow.begin} aria-disabled={signingOut || undefined} aria-busy={signingOut || undefined} className={buttonClass('secondary')}>
          <LogOutIcon />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
        <p className="mt-3 text-body text-muted">Signing out keeps your progress on this device.</p>
        <SignOutConfirm flow={signOutFlow} />
      </div>
    </SideSection>
  )
}
