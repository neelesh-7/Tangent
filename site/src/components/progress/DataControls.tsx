import { useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { useAccount } from '../../lib/progress/account'
import { getProgress } from '../../lib/progress/store'
import { IMPORT_PROBLEM_COPY, MAX_IMPORT_BYTES, importAddsNothing, importProgress, parseProgressFile, previewImport, type ImportSummary } from '../../lib/progress/transfer'
import type { ProgressState } from '../../lib/progress/types'
import { showToast } from '../account/toast'
import { ConfirmDialog } from './ConfirmDialog'
import { downloadProgressJson } from './exportProgress'
import { AlertIcon, DownloadIcon, RefreshIcon, UploadIcon } from './icons'
import { NOTHING_NEW, importAdds, importHolds, importedMessage } from './importWording'
import { UNSYNCED_RESET_ADVICE, UNSYNCED_RESET_WARNING, useResetFlow, type ResetFlowState } from './resetFlow'
import { buttonClass } from './styles'

interface PendingImport {
  state: ProgressState
  summary: ImportSummary
  fileName: string
}

type FocusTarget = () => HTMLElement | null | undefined

/**
 * Export, import (merge) and reset the progress kept in this browser. Works
 * signed out. `afterReset` says where focus goes once the reset button is gone.
 * Signed in, the reset uploads first and asks when that didn't reach the account (resetFlow.ts).
 */
export function DataControls({ afterReset }: { afterReset?: FocusTarget }) {
  const { account, syncNow } = useAccount()
  const fileRef = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const reset = useResetFlow()
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // choosing the same file again still fires change
    setImportError(null)
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError(IMPORT_PROBLEM_COPY['too-big'])
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      setImportError('We couldn’t read that file. Try choosing it again.')
      return
    }
    // The file is untrusted: whatever is in it, the page must not fall over.
    try {
      const parsed = parseProgressFile(text)
      if (!parsed.ok) {
        setImportError(IMPORT_PROBLEM_COPY[parsed.problem])
        return
      }
      // counted on the merge itself, so a file that only adds watching to a video here still imports
      const summary = previewImport(getProgress(), parsed.state)
      if (importAddsNothing(summary)) {
        showToast(NOTHING_NEW, 'info')
        return
      }
      setPending({ state: parsed.state, summary, fileName: file.name })
    } catch {
      setImportError(IMPORT_PROBLEM_COPY['not-progress'])
    }
  }

  function confirmImport() {
    if (!pending) return
    let done: ImportSummary
    try {
      done = importProgress(pending.state)
    } catch {
      setPending(null)
      setImportError(IMPORT_PROBLEM_COPY['not-progress'])
      return
    }
    setPending(null)
    showToast(importedMessage(done), importAddsNothing(done) ? 'info' : 'success')
    if (account) void syncNow()
  }

  return (
    <>
      {/* only the rows are divided: the dialogs (always in the DOM) sit after the list, so the last row keeps no line of its own */}
      <div className="divide-y divide-line">
        <Row
          title="Download my progress (.json)"
          body="Everything saved in this browser, as a file you can keep or import on another device."
          action={
            <button type="button" onClick={downloadProgressJson} className={buttonClass('secondary', 'md', 'w-full sm:w-auto')}>
              <DownloadIcon />
              Download
            </button>
          }
        />
        <Row
          title="Import progress (.json)"
          body="Adds a downloaded progress file to what’s on this device. Nothing here is deleted, and nothing is counted twice."
          action={
            <>
              <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-describedby={importError ? errorId : undefined}
                className={buttonClass('secondary', 'md', 'w-full sm:w-auto')}
              >
                <UploadIcon />
                Choose a file
              </button>
            </>
          }
        >
          {importError ? (
            <p id={errorId} role="alert" className="mt-3 flex items-start gap-2 text-body text-danger">
              <AlertIcon size={18} className="mt-0.5 text-danger-mark" />
              <span>{importError}</span>
            </p>
          ) : null}
        </Row>
        <Row
          title="Reset all progress"
          body={account ? 'Clears this browser and signs you out. Your synced progress stays in your account.' : 'Deletes everything saved on this device. It can’t be undone.'}
          action={
            <button type="button" onClick={reset.open} className={buttonClass('danger-outline', 'md', 'w-full sm:w-auto')}>
              <RefreshIcon />
              Reset progress
            </button>
          }
        />
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="Import this progress?"
        confirmLabel="Import"
        tone="primary"
        onConfirm={confirmImport}
        onCancel={() => setPending(null)}
      >
        {pending ? (
          <>
            <p>
              <strong className="text-ink">{pending.fileName}</strong> has {importHolds(pending.summary)}. New to this device: {importAdds(pending.summary)}.
            </p>
            <p>They’ll be added to your progress here. Nothing is deleted.</p>
          </>
        ) : null}
      </ConfirmDialog>

      <ResetDialogs reset={reset} afterReset={afterReset} />
    </>
  )
}

/**
 * The reset's two dialogs (resetFlow.ts): the confirm, then, signed in, the question when the final
 * upload didn't reach the account. Both start on Cancel, and focus goes back to "Reset progress".
 */
export function ResetDialogs({
  reset,
  afterReset,
}: {
  reset: Pick<ResetFlowState, 'dialog' | 'busy' | 'account' | 'confirm' | 'resetAnyway' | 'cancel'>
  afterReset?: FocusTarget
}) {
  return (
    <>
      <ConfirmDialog
        open={reset.dialog === 'confirm'}
        title="Reset progress on this device?"
        confirmLabel={reset.busy ? 'Resetting…' : 'Reset progress'}
        busy={reset.busy}
        onConfirm={reset.confirm}
        onCancel={reset.cancel}
        finalFocus={afterReset}
      >
        <p>This deletes everything saved on this device: videos watched, answers, test results and your mistakes log.</p>
        {reset.account !== null ? (
          <p>
            Your progress syncs to your account first, then you’re signed out of <strong className="text-ink">{reset.account}</strong>. Signing in again brings it back.
          </p>
        ) : (
          <p>It can’t be undone. Download your progress first if you might want it later.</p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={reset.dialog === 'unsynced'}
        title="Reset progress now?"
        confirmLabel={reset.busy ? 'Resetting…' : 'Reset anyway'}
        busy={reset.busy}
        onConfirm={reset.resetAnyway}
        onCancel={reset.cancel}
        finalFocus={afterReset}
      >
        <p>{UNSYNCED_RESET_WARNING}</p>
        <p>{UNSYNCED_RESET_ADVICE}</p>
      </ConfirmDialog>
    </>
  )
}

/** One control: what it does on the left, its button on the right (under it on a phone). */
function Row({ title, body, action, children }: { title: string; body: string; action: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 py-6 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-8">
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-body font-medium tracking-normal text-ink">{title}</h3>
        <p className="mt-1 max-w-[62ch] text-body text-muted">{body}</p>
        {children}
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  )
}
