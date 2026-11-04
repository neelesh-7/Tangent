import { useState } from 'react'
import { useAccount } from '../../lib/progress/account'
import { resetProgress } from '../../lib/progress/store'
import { showToast } from '../account/toast'
import { ConfirmDialog } from './ConfirmDialog'
import { downloadProgressJson } from './exportProgress'
import { DownloadIcon, RefreshIcon } from './icons'
import { buttonClass, cardClass, cx } from './styles'

/** Export / reset the progress kept in this browser. `afterReset` says where focus goes once these controls are gone. */
export function DataControls({ afterReset }: { afterReset?: () => HTMLElement | null | undefined }) {
  const { account, signOut } = useAccount()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function reset() {
    setBusy(true)
    try {
      // Signed in: sign out first so the account copy stays safe and doesn't refill this device.
      if (account) await signOut()
      resetProgress()
      showToast('Progress on this device was reset.', 'info')
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className={cx(cardClass, 'p-5 sm:p-6')}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="font-sans text-base font-semibold tracking-normal text-ink">Export my progress</h3>
          <p className="mt-1 text-sm text-muted">Download everything saved in this browser as a JSON file.</p>
          <button type="button" onClick={downloadProgressJson} className={buttonClass('secondary', 'md', 'mt-3')}>
            <DownloadIcon />
            Export my progress
          </button>
        </div>
        <div>
          <h3 className="font-sans text-base font-semibold tracking-normal text-ink">Reset progress on this device</h3>
          <p className="mt-1 text-sm text-muted">
            {account ? 'Clears this browser and signs you out. Your account keeps its copy.' : 'Clears everything saved in this browser. This can’t be undone.'}
          </p>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={buttonClass('danger-outline', 'md', 'mt-3')}
          >
            <RefreshIcon />
            Reset progress
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Reset progress on this device?"
        confirmLabel={busy ? 'Resetting…' : 'Reset progress'}
        busy={busy}
        onConfirm={reset}
        onCancel={() => setConfirming(false)}
        finalFocus={afterReset}
      >
        <p>This clears your videos watched, answers, quiz results and mistakes log from this browser.</p>
        {account ? (
          <p>
            You’ll be signed out of <strong className="text-ink">{account.username}</strong> first. Your account keeps everything, and signing in again brings it back.
          </p>
        ) : (
          <p>You’re not signed in, so this can’t be undone. Export your progress first if you might want it later.</p>
        )}
      </ConfirmDialog>
    </div>
  )
}
