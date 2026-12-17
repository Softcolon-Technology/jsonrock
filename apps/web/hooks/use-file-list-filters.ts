'use client'

import { useAuth } from '@clerk/nextjs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api/client'
import {
  fileFiltersActive,
  type DateFilter,
  type DateRange,
  type FileListFilterState,
  type SortMode,
  type TypeFilter,
} from '@/lib/file-list-filters'
import type { RemoteFile } from '@/types/library'

type FilePage = {
  files: RemoteFile[]
  page: number
  limit: number
  total: number
  totalFiles: number
}
const PAGE_SIZE = 10

/** Fetch a filtered page from the server. `revision` invalidates after file mutations. */
export function useFileListFilters(
  revision: RemoteFile[],
  projectId?: string,
  enabled = true
) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const [query, setQuery] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [sort, setSort] = useState<SortMode>('recent')
  const [date, setDate] = useState<DateFilter>('any')
  const [dateRange, setDateRange] = useState<DateRange>({ start: '', end: '' })
  const [labelIds, setLabelIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [result, setResult] = useState<FilePage>({
    files: [],
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalFiles: 0,
  })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const silentRefresh = useRef(false)
  useEffect(() => {
    setResult({ files: [], page: 1, limit: PAGE_SIZE, total: 0, totalFiles: 0 })
    setPage(1)
  }, [userId, projectId])
  const state: FileListFilterState = {
    query,
    type,
    sort,
    date,
    dateRange,
    labelIds,
  }
  const params = useMemo(() => {
    const p = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      query: query.trim(),
      type,
      sort,
    })
    if (projectId) p.set('projectId', projectId)
    if (labelIds.length) p.set('labels', labelIds.join(','))
    const now = new Date()
    if (date === 'today')
      p.set(
        'from',
        new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
      )
    if (date === '7d' || date === '30d')
      p.set(
        'from',
        new Date(
          now.getTime() - (date === '7d' ? 7 : 30) * 86400000
        ).toISOString()
      )
    if (date === 'custom' && dateRange.start && dateRange.end) {
      const start = new Date(`${dateRange.start}T00:00:00`)
      const end = new Date(`${dateRange.end}T00:00:00`)
      end.setDate(end.getDate() + 1)
      p.set('from', start.toISOString())
      p.set('to', end.toISOString())
    }
    return p.toString()
  }, [page, pageSize, query, type, sort, date, dateRange, labelIds, projectId])

  useEffect(() => {
    if (!enabled || !isLoaded || !isSignedIn) {
      if (isLoaded) setLoading(false)
      return
    }
    const controller = new AbortController()
    if (!silentRefresh.current) {
      setLoading(true)
      setRefreshing(false)
    }
    silentRefresh.current = false
    setError(null)
    const timer = setTimeout(() => {
      void apiFetch<FilePage>(`/files/page?${params}`, {
        getToken,
        signal: controller.signal,
      })
        .then((data) => {
          if (controller.signal.aborted) return
          setResult(data)
          if (data.page !== page) setPage(data.page)
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted)
            setError(
              err instanceof Error ? err.message : 'Could not load files'
            )
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false)
            setRefreshing(false)
          }
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [
    getToken,
    isLoaded,
    isSignedIn,
    userId,
    params,
    page,
    revision,
    retryKey,
    enabled,
  ])

  const resetFilters = () => {
    setQuery('')
    setType('all')
    setSort('recent')
    setDate('any')
    setDateRange({ start: '', end: '' })
    setLabelIds([])
    setPage(1)
  }
  const rename = async (
    file: RemoteFile,
    title: string,
    save: (file: RemoteFile, title: string) => Promise<RemoteFile | void>
  ) => {
    const updated = await save(file, title)
    setResult((current) => {
      const files = current.files.map((item) =>
        item.slug === file.slug
          ? {
              ...item,
              title: updated?.title ?? title,
              updatedAt: updated?.updatedAt ?? item.updatedAt,
            }
          : item
      )
      if (
        sort === 'recent' &&
        current.page === 1 &&
        !query.trim() &&
        date === 'any'
      ) {
        files.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      }
      return { ...current, files }
    })
    // A renamed file can cross page boundaries or stop matching a filter.
    if (
      sort !== 'recent' ||
      result.page !== 1 ||
      query.trim() ||
      date !== 'any'
    ) {
      silentRefresh.current = true
      setRetryKey((value) => value + 1)
    }
  }
  return {
    query,
    type,
    sort,
    date,
    dateRange,
    labelIds,
    page: result.page,
    pageSize,
    total: result.total,
    totalFiles: result.totalFiles,
    visible: result.files,
    loading,
    refreshing,
    error,
    refresh: () => {
      silentRefresh.current = true
      setRefreshing(true)
      setRetryKey((value) => value + 1)
    },
    retry: () => setRetryKey((value) => value + 1),
    rename,
    setQuery: (v: string) => {
      setQuery(v.slice(0, 200))
      setPage(1)
    },
    setType: (v: TypeFilter) => {
      setType(v)
      setPage(1)
    },
    setSort: (v: SortMode) => {
      setSort(v)
      setPage(1)
    },
    setDate: (v: DateFilter) => {
      setDate(v)
      setPage(1)
    },
    setDateRange: (v: DateRange) => {
      setDateRange(v)
      setDate('custom')
      setPage(1)
    },
    toggleLabelFilter: (id: string) => {
      setLabelIds((prev) =>
        prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
      )
      setPage(1)
    },
    setLabelIds: (ids: string[]) => {
      setLabelIds(ids)
      setPage(1)
    },
    setPage,
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
    resetFilters,
    filtersActive: fileFiltersActive(state),
  }
}
