'use client'

import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '../ui/button'
import { Dialog, DialogFooter, DialogHeader } from '../ui/dialog'
import { DropdownMenu } from '../ui/dropdown-menu'
import { SearchInput } from '../ui/search-input'
import { LabelMenu } from './label-menu'
import {
  FILE_DATE_LABEL,
  FILE_SORT_LABEL,
  type DateFilter,
  type DateRange,
  type SortMode,
  type TypeFilter,
} from '@/lib/file-list-filters'
import { DOC_TYPE_LABEL } from '@/lib/library-format'
import type { DocType, FileLabel } from '@/types/library'

const TYPE_ITEMS: { key: TypeFilter; label: string }[] = [
  { key: 'all', label: 'All types' },
  ...(['json', 'text', 'markdown', 'html'] as DocType[]).map((t) => ({
    key: t as TypeFilter,
    label: DOC_TYPE_LABEL[t],
  })),
]

export interface FileListToolbarProps {
  /** Section heading count (total files before filter). */
  totalCount: number
  title?: string
  hideHeading?: boolean
  /** Optional hint on the right (e.g. “Not in a project”). */
  hint?: string
  testIdPrefix?: string
  query: string
  type: TypeFilter
  sort: SortMode
  date: DateFilter
  dateRange: DateRange
  filtersActive: boolean
  onQueryChange: (q: string) => void
  onTypeChange: (t: TypeFilter) => void
  onSortChange: (s: SortMode) => void
  onDateChange: (d: DateFilter) => void
  onDateRangeChange: (range: DateRange) => void
  onReset: () => void
  onRefresh?: () => void
  refreshing?: boolean
  /** Available labels for filter (personal or project catalog). */
  labels?: FileLabel[]
  labelIds?: string[]
  onToggleLabel?: (id: string) => void
  onClearLabels?: () => void
  /** Owner can create custom labels from the filter menu. */
  canCreateLabel?: boolean
  onCreateLabel?: (name: string, color: string) => Promise<void>
}

/** Shared search + type / date / sort / reset controls for Library & Project files. */
export function FileListToolbar({
  totalCount,
  title = 'Files',
  hideHeading = false,
  hint,
  testIdPrefix = 'files',
  query,
  type,
  sort,
  date,
  dateRange,
  filtersActive,
  onQueryChange,
  onTypeChange,
  onSortChange,
  onDateChange,
  onDateRangeChange,
  onReset,
  onRefresh,
  refreshing = false,
  labels = [],
  labelIds = [],
  onToggleLabel,
  onClearLabels,
  canCreateLabel = false,
  onCreateLabel,
}: FileListToolbarProps) {
  const titleId = useId()
  const [rangeOpen, setRangeOpen] = useState(false)
  const [rangeDraft, setRangeDraft] = useState<DateRange>({
    start: '',
    end: '',
  })
  const validRange = Boolean(
    rangeDraft.start && rangeDraft.end && rangeDraft.start <= rangeDraft.end
  )
  return (
    <div className='flex flex-wrap items-center justify-between gap-2.5'>
      {!hideHeading && (
        <div className='flex items-center gap-2'>
          <h2 className='m-0 text-base font-semibold'>
            {title}{' '}
            <span className='font-medium text-[var(--jr-muted-2)]'>
              · {totalCount}
            </span>
          </h2>
          {onRefresh && (
            <button
              type='button'
              onClick={onRefresh}
              disabled={refreshing}
              aria-label='Refresh files'
              title='Refresh files'
              data-testid={`${testIdPrefix}-refresh`}
              className='inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jr-muted)] hover:bg-[var(--jr-hover)] hover:text-[var(--jr-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)] disabled:cursor-wait disabled:opacity-60'
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'animate-spin' : undefined}
                aria-hidden='true'
              />
            </button>
          )}
        </div>
      )}
      <div className='flex flex-wrap items-center gap-1.5 max-sm:w-full'>
        <SearchInput
          label='Search files by name or slug'
          placeholder='Search name or slug'
          value={query}
          onChange={onQueryChange}
          testId={`${testIdPrefix}-search`}
          className='h-8 w-[200px] max-sm:w-full'
        />
        <DropdownMenu
          align='end'
          renderTrigger={(p) => (
            <Button
              variant='secondary'
              className='h-8 rounded-lg px-2.5 text-xs'
              data-testid={`${testIdPrefix}-type-filter`}
              {...p}
            >
              {TYPE_ITEMS.find((i) => i.key === type)!.label}
              <ChevronDown size={12} />
            </Button>
          )}
          items={TYPE_ITEMS.map((i) => ({
            key: i.key,
            label: i.label,
            icon:
              type === i.key ? <Check size={14} /> : <span className='w-3.5' />,
            onSelect: () => onTypeChange(i.key),
          }))}
        />
        <DropdownMenu
          align='end'
          renderTrigger={(p) => (
            <Button
              variant='secondary'
              className='h-8 max-w-[150px] truncate rounded-lg px-2.5 text-xs'
              data-testid={`${testIdPrefix}-date-filter`}
              {...p}
            >
              <span
                className='truncate'
                title={
                  date === 'custom'
                    ? `${dateRange.start} – ${dateRange.end}`
                    : undefined
                }
              >
                {FILE_DATE_LABEL[date]}
              </span>
              <ChevronDown size={12} />
            </Button>
          )}
          items={(Object.keys(FILE_DATE_LABEL) as DateFilter[]).map((k) => ({
            key: k,
            label: FILE_DATE_LABEL[k],
            icon: date === k ? <Check size={14} /> : <span className='w-3.5' />,
            onSelect: () => {
              if (k === 'custom') {
                setRangeDraft(dateRange)
                setRangeOpen(true)
              } else onDateChange(k)
            },
          }))}
        />
        <Dialog
          open={rangeOpen}
          onClose={() => setRangeOpen(false)}
          labelledBy={titleId}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!validRange) return
              onDateRangeChange(rangeDraft)
              setRangeOpen(false)
            }}
          >
            <DialogHeader
              id={titleId}
              title='Custom date range'
              description='Show files edited between these dates, inclusive.'
            />
            <div className='grid gap-3 px-5 sm:grid-cols-2'>
              <label className='flex min-w-0 flex-col gap-1 text-sm font-medium'>
                From
                <input
                  type='date'
                  required
                  value={rangeDraft.start}
                  max={rangeDraft.end || undefined}
                  onChange={(event) =>
                    setRangeDraft((range) => ({
                      ...range,
                      start: event.target.value,
                    }))
                  }
                  className='h-10 min-w-0 rounded-lg border border-[var(--jr-border)] bg-[var(--jr-bg)] px-2 text-sm text-[var(--jr-text)] outline-none focus:border-[var(--jr-accent)]'
                />
              </label>
              <label className='flex min-w-0 flex-col gap-1 text-sm font-medium'>
                To
                <input
                  type='date'
                  required
                  value={rangeDraft.end}
                  min={rangeDraft.start || undefined}
                  onChange={(event) =>
                    setRangeDraft((range) => ({
                      ...range,
                      end: event.target.value,
                    }))
                  }
                  className='h-10 min-w-0 rounded-lg border border-[var(--jr-border)] bg-[var(--jr-bg)] px-2 text-sm text-[var(--jr-text)] outline-none focus:border-[var(--jr-accent)]'
                />
              </label>
            </div>
            {rangeDraft.start && rangeDraft.end && !validRange && (
              <p
                role='alert'
                className='m-0 px-5 pt-2 text-xs text-[var(--jr-danger)]'
              >
                The end date must be on or after the start date.
              </p>
            )}
            <DialogFooter>
              <Button
                type='button'
                variant='secondary'
                onClick={() => setRangeOpen(false)}
              >
                Cancel
              </Button>
              <Button type='submit' variant='primary' disabled={!validRange}>
                Apply range
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
        {onToggleLabel ? (
          <LabelMenu
            mode='filter'
            labels={labels}
            selectedIds={labelIds}
            onToggle={onToggleLabel}
            onClear={onClearLabels}
            canCreate={canCreateLabel}
            onCreate={onCreateLabel}
            testId={`${testIdPrefix}-label-filter`}
          />
        ) : null}
        <DropdownMenu
          align='end'
          renderTrigger={(p) => (
            <Button
              variant='secondary'
              className='h-8 max-w-[140px] truncate rounded-lg px-2.5 text-xs'
              data-testid={`${testIdPrefix}-sort`}
              {...p}
            >
              {FILE_SORT_LABEL[sort]}
              <ChevronDown size={12} />
            </Button>
          )}
          items={(Object.keys(FILE_SORT_LABEL) as SortMode[]).map((k) => ({
            key: k,
            label: FILE_SORT_LABEL[k],
            icon: sort === k ? <Check size={14} /> : <span className='w-3.5' />,
            onSelect: () => onSortChange(k),
          }))}
        />
        {filtersActive && (
          <Button
            type='button'
            variant='secondary'
            className='h-8 rounded-lg px-2.5 text-xs'
            data-testid={`${testIdPrefix}-reset-filters`}
            onClick={onReset}
            title='Reset filters'
          >
            <RotateCcw size={12} />
            Reset
          </Button>
        )}
        {hint ? (
          <span className='whitespace-nowrap text-[13px] text-[var(--jr-muted)] max-sm:hidden'>
            {hint}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export interface FileListPaginationProps {
  page: number
  pageSize: number
  total: number
  loading?: boolean
  testIdPrefix?: string
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export function FileListPagination({
  page,
  pageSize,
  total,
  loading,
  testIdPrefix = 'files',
  onPageChange,
  onPageSizeChange,
}: FileListPaginationProps) {
  if (!total) return null
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <nav
      aria-label='File pagination'
      className='flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--jr-muted)]'
    >
      <span aria-live='polite'>
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}{' '}
        of {total} files
      </span>
      <div className='flex flex-wrap items-center gap-2'>
        <span>Rows per page</span>
        <DropdownMenu
          align='end'
          renderTrigger={(props) => (
            <Button
              {...props}
              size='sm'
              disabled={loading}
              aria-label={`Rows per page: ${pageSize}`}
              data-testid={`${testIdPrefix}-page-size`}
            >
              {pageSize}
              <ChevronDown size={12} />
            </Button>
          )}
          items={[10, 20, 50, 100].map((size) => ({
            key: String(size),
            label: String(size),
            checked: size === pageSize,
            onSelect: () => onPageSizeChange(size),
          }))}
        />
        <Button
          size='sm'
          className='w-[34px] px-0'
          aria-label='Previous page'
          title='Previous page'
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          data-testid={`${testIdPrefix}-previous-page`}
        >
          <ChevronLeft size={16} aria-hidden='true' />
        </Button>
        <span>
          Page {page} of {pages}
        </span>
        <Button
          size='sm'
          className='w-[34px] px-0'
          aria-label='Next page'
          title='Next page'
          disabled={loading || page >= pages}
          onClick={() => onPageChange(page + 1)}
          data-testid={`${testIdPrefix}-next-page`}
        >
          <ChevronRight size={16} aria-hidden='true' />
        </Button>
      </div>
    </nav>
  )
}
