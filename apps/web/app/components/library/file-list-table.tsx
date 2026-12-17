'use client'

import type { ReactNode } from 'react'

export interface FileListTableProps {
  children: ReactNode
  /** Accessible name for the table. */
  label?: string
  className?: string
}

/** Responsive file table: real table on sm+, stacked rows on mobile. */
export function FileListTable({
  children,
  label = 'Files',
  className,
}: FileListTableProps) {
  return (
    <div
      className={
        className ??
        'overflow-hidden rounded-[14px] border border-[var(--jr-border)] bg-[var(--jr-surface)]'
      }
    >
      <table
        aria-label={label}
        className='w-full border-collapse text-left max-sm:block'
      >
        <thead className='hidden border-b border-[var(--jr-border)] bg-[var(--jr-bg)] text-xs font-semibold text-[var(--jr-muted)] sm:table-header-group'>
          <tr>
            <th scope='col' className='px-4 py-2.5'>
              Type
            </th>
            <th scope='col' className='px-2 py-2.5'>
              File
            </th>
            <th scope='col' className='px-4 py-2.5 text-right'>
              Actions
            </th>
          </tr>
        </thead>
        <tbody className='max-sm:block'>{children}</tbody>
      </table>
    </div>
  )
}

/** Mirrors the file rows while a page is being fetched. */
export function FileListSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div
      role='status'
      aria-label='Loading files'
      aria-busy='true'
      data-testid='file-list-loading'
    >
      <span className='sr-only'>Loading files…</span>
      <FileListTable label='Files loading'>
        {Array.from({ length: Math.min(rows, 10) }, (_, index) => (
          <tr
            key={index}
            aria-hidden='true'
            className='border-b border-[var(--jr-border)] last:border-b-0 max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:px-3 max-sm:py-3'
          >
            <td className='w-14 px-4 py-3 max-sm:w-auto max-sm:p-0'>
              <div className='h-5 w-11 animate-pulse rounded-md bg-[var(--jr-hover)] motion-reduce:animate-none' />
            </td>
            <td className='px-2 py-3 max-sm:min-w-0 max-sm:flex-1 max-sm:p-0'>
              <div className='flex flex-col gap-2'>
                <div className='h-3.5 w-40 max-w-[75%] animate-pulse rounded bg-[var(--jr-hover)] motion-reduce:animate-none' />
                <div className='h-3 w-52 max-w-[90%] animate-pulse rounded bg-[var(--jr-hover)] motion-reduce:animate-none' />
              </div>
            </td>
            <td className='px-4 py-3 max-sm:p-0'>
              <div className='ml-auto flex justify-end gap-3'>
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className='h-7 w-7 animate-pulse rounded-lg bg-[var(--jr-hover)] motion-reduce:animate-none max-sm:hidden'
                  />
                ))}
                <div className='hidden h-7 w-7 animate-pulse rounded-lg bg-[var(--jr-hover)] motion-reduce:animate-none max-sm:block' />
              </div>
            </td>
          </tr>
        ))}
      </FileListTable>
    </div>
  )
}
