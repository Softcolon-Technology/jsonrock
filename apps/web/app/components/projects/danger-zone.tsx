'use client'

import { useId, useState } from 'react'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { PortalFullScreenLoader } from '../Loader'
import { pluralize } from '@/lib/library-format'

export interface DangerZoneProps {
  fileCount: number
  projectName: string
  navigating?: boolean
  open: boolean
  onClose: () => void
  onDelete: (confirmationName: string) => Promise<void>
}

export function DangerZone({
  fileCount,
  projectName,
  navigating = false,
  open,
  onClose,
  onDelete,
}: DangerZoneProps) {
  const inputId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const matches = confirmation === projectName
  const deleting = busy || navigating

  return (
    <>
      <ConfirmDialog
        open={open}
        variant='danger'
        testId='delete-project-dialog'
        title='Delete this project?'
        description={`This permanently removes ${pluralize(fileCount, 'remote file')}, all members and pending invites, and clears local copies on this device. This can’t be undone.`}
        confirmLabel='Delete project'
        busy={deleting}
        confirmDisabled={!matches}
        onCancel={() => {
          onClose()
          setConfirmation('')
          setError(null)
        }}
        onConfirm={async () => {
          if (!matches || busy) return
          setBusy(true)
          setError(null)
          try {
            await onDelete(confirmation)
          } catch (e) {
            setError(
              e instanceof Error ? e.message : 'Could not delete project'
            )
          } finally {
            setBusy(false)
          }
        }}
      >
        <label htmlFor={inputId} className='text-sm text-[var(--jr-text)]'>
          Type <strong className='break-all'>{projectName}</strong> to confirm.
        </label>
        <input
          id={inputId}
          type='text'
          value={confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value)
            setError(null)
          }}
          disabled={busy}
          autoComplete='off'
          spellCheck={false}
          data-testid='delete-project-name'
          className='h-10 w-full rounded-lg border border-[var(--jr-border)] bg-[var(--jr-bg)] px-3 text-sm text-[var(--jr-text)] outline-none focus:border-[var(--jr-accent)] focus:ring-2 focus:ring-[var(--jr-accent)]/30'
        />
        {error && (
          <p role='alert' className='m-0 text-sm text-[var(--jr-danger)]'>
            {error}
          </p>
        )}
      </ConfirmDialog>
      {deleting && (
        <PortalFullScreenLoader
          label={navigating ? 'Opening Workspace…' : 'Deleting project…'}
          showLabel
        />
      )}
    </>
  )
}
