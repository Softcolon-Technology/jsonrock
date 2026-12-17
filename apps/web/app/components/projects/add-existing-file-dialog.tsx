'use client'

import { useEffect, useId, useState } from 'react'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogFooter, DialogHeader } from '../ui/dialog'
import { SearchInput } from '../ui/search-input'
import { TypePill } from '../ui/type-pill'
import { formatRelative } from '@/lib/library-format'
import { useFileListFilters } from '@/hooks/use-file-list-filters'
import { FileListPagination } from '../library/file-list-toolbar'
import type { RemoteFile } from '@/types/library'

export interface AddExistingFileDialogProps {
  open: boolean
  projectName: string
  /** Standalone files that can be added. */
  revision: RemoteFile[]
  onClose: () => void
  onAdd: (slugs: string[]) => Promise<void>
}

export function AddExistingFileDialog({
  open,
  projectName,
  revision,
  onClose,
  onAdd,
}: AddExistingFileDialogProps) {
  const titleId = useId()
  const f = useFileListFilters(revision, undefined, open)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      f.resetFilters()
      setSelected(new Set())
      setError(null)
    }
    // Reset only on opening, not when the hook's callbacks are recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const toggle = (slug: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await onAdd([...selected])
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add files')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      dismissible={!busy}
      testId='add-existing-file-dialog'
    >
      <DialogHeader
        id={titleId}
        title={`Add existing file to ${projectName}`}
        description='Choose standalone files to move into this project. Members get access according to their role.'
      />
      <div className='px-5 pb-2'>
        <SearchInput
          label='Search files'
          placeholder='Search standalone files'
          value={f.query}
          onChange={f.setQuery}
          className='w-full'
          testId='add-existing-search'
        />
      </div>
      <div className='flex max-h-72 flex-col overflow-y-auto px-3 pb-2 pt-1'>
        {f.loading ? (
          <p className='m-0 px-2 py-6 text-center text-[13px] text-[var(--jr-muted)]'>
            Loading files…
          </p>
        ) : f.error ? (
          <p role='alert' className='px-2 py-4 text-sm text-[var(--jr-danger)]'>
            {f.error}{' '}
            <button type='button' onClick={f.retry} className='underline'>
              Retry
            </button>
          </p>
        ) : f.visible.length === 0 ? (
          <p className='m-0 px-2 py-6 text-center text-[13px] text-[var(--jr-muted)]'>
            {f.totalFiles === 0
              ? 'No standalone files to add.'
              : `No files match “${f.query.trim()}”.`}
          </p>
        ) : (
          f.visible.map((f) => (
            <label
              key={f.slug}
              className='flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2.5 hover:bg-[var(--jr-bg)]'
            >
              <Checkbox
                checked={selected.has(f.slug)}
                onChange={() => toggle(f.slug)}
                data-testid='add-existing-option'
              />
              <TypePill type={f.type} />
              <span className='flex min-w-0 flex-1 flex-col gap-px'>
                <span className='truncate font-semibold'>{f.title}</span>
                <span className='text-xs text-[var(--jr-muted)]'>
                  Edited {formatRelative(f.updatedAt)}
                </span>
              </span>
            </label>
          ))
        )}
      </div>
      <div className='px-5 pt-2'>
        <FileListPagination
          page={f.page}
          pageSize={f.pageSize}
          total={f.total}
          loading={f.loading}
          testIdPrefix='add-existing'
          onPageChange={f.setPage}
          onPageSizeChange={f.setPageSize}
        />
      </div>
      {error && (
        <p
          role='alert'
          className='m-0 px-5 pb-2 text-[13px] text-[var(--jr-danger)]'
        >
          {error}
        </p>
      )}
      <DialogFooter>
        <Button
          variant='secondary'
          className='h-9 text-[var(--jr-text-2)]'
          onClick={onClose}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button
          variant='primary'
          className='h-9'
          onClick={submit}
          disabled={busy || selected.size === 0}
          data-testid='add-existing-confirm'
        >
          {busy
            ? 'Adding…'
            : selected.size > 0
              ? `Add ${selected.size} ${selected.size === 1 ? 'file' : 'files'}`
              : 'Add'}
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
