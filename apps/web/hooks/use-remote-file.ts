'use client'

import { useAuth } from '@clerk/nextjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteFile, getFileMeta, moveFile, renameFile } from '@/lib/api/files'
import { apiFetch, isApiError } from '@/lib/api/client'
import { listProjects } from '@/lib/api/projects'
import {
  invalidateRemoteLibrary,
  type CachedLibrary,
  type RemoteProjectGroup,
} from '@/lib/api/library-cache'
import { errorMessage } from '@/hooks/use-library'
import { isProjectsEnabled } from '@/lib/feature-flags'
import type { Project, RemoteFile } from '@/types/library'
import type {
  DateFilter,
  DateRange,
  SortMode,
  TypeFilter,
} from '@/lib/file-list-filters'

export type { RemoteProjectGroup }
export type RemoteLibrary = CachedLibrary
export { invalidateRemoteLibrary }

const EMPTY: CachedLibrary = { standalone: [], groups: [], projects: [] }
const EMPTY_FILE: { file: RemoteFile | null; project: Project | null } = {
  file: null,
  project: null,
}

/** Remote library for the Files modal (Remote tab). No-op when disabled. */
export function useRemoteLibrary(
  enabled = true,
  query = '',
  filters?: {
    type: TypeFilter
    sort: SortMode
    date: DateFilter
    dateRange: DateRange
  }
) {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const [data, setData] = useState<CachedLibrary>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [total, setTotal] = useState(0)
  const requestRef = useRef(0)
  const active = enabled && isProjectsEnabled && isLoaded && !!isSignedIn

  useEffect(() => {
    setData(EMPTY)
    setTotal(0)
    setPage(1)
  }, [userId])

  const refresh = useCallback(
    async (_force = false) => {
      if (!active) return
      const request = ++requestRef.current
      if (!_force) setLoading(true)
      setRefreshing(true)
      setError(null)
      try {
        const params = new URLSearchParams({
          scope: 'all',
          page: String(page),
          limit: String(pageSize),
          query: query.trim().slice(0, 200),
          type: filters?.type ?? 'all',
          sort: filters?.sort ?? 'recent',
        })
        const date = filters?.date ?? 'any'
        const now = new Date()
        if (date === 'today')
          params.set(
            'from',
            new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate()
            ).toISOString()
          )
        if (date === '7d' || date === '30d')
          params.set(
            'from',
            new Date(
              now.getTime() - (date === '7d' ? 7 : 30) * 86400000
            ).toISOString()
          )
        if (
          date === 'custom' &&
          filters?.dateRange.start &&
          filters.dateRange.end
        ) {
          const start = new Date(`${filters.dateRange.start}T00:00:00`)
          const end = new Date(`${filters.dateRange.end}T00:00:00`)
          end.setDate(end.getDate() + 1)
          params.set('from', start.toISOString())
          params.set('to', end.toISOString())
        }
        const [result, projectResult] = await Promise.all([
          apiFetch<{ files: RemoteFile[]; total: number; page: number }>(
            `/files/page?${params}`,
            { getToken }
          ),
          listProjects(getToken),
        ])
        if (request !== requestRef.current) return
        const standalone = result.files.filter((file) => !file.projectId)
        const groups = projectResult.projects
          .map((project) => ({
            project,
            files: result.files.filter((file) => file.projectId === project.id),
          }))
          .filter((group) => group.files.length > 0)
        setData({ standalone, groups, projects: projectResult.projects })
        setTotal(result.total)
        if (result.page !== page) setPage(result.page)
      } catch (e) {
        if (request === requestRef.current)
          setError(errorMessage(e, 'Could not load remote files'))
      } finally {
        if (request === requestRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [
      active,
      getToken,
      page,
      pageSize,
      query,
      filters?.type,
      filters?.sort,
      filters?.date,
      filters?.dateRange.start,
      filters?.dateRange.end,
    ]
  )

  useEffect(() => {
    setPage(1)
  }, [
    query,
    filters?.type,
    filters?.sort,
    filters?.date,
    filters?.dateRange.start,
    filters?.dateRange.end,
  ])
  useEffect(() => {
    const requestCounter = requestRef
    if (!active) {
      requestRef.current++
      return
    }
    setLoading(true)
    const timer = setTimeout(() => void refresh(), 200)
    return () => {
      clearTimeout(timer)
      requestCounter.current++
    }
  }, [active, refresh, userId])

  const rename = useCallback(
    async (slug: string, title: string) => {
      const result = await renameFile(getToken, slug, title)
      invalidateRemoteLibrary()
      const patch = (files: RemoteFile[]) =>
        files
          .map((file) =>
            file.slug === slug
              ? {
                  ...file,
                  title: result.file?.title ?? title,
                  updatedAt: result.file?.updatedAt ?? file.updatedAt,
                }
              : file
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      setData((current) => ({
        ...current,
        standalone: patch(current.standalone),
        groups: current.groups.map((group) => ({
          ...group,
          files: patch(group.files),
        })),
      }))
      if (
        query.trim() ||
        page !== 1 ||
        (filters?.sort && filters.sort !== 'recent') ||
        (filters?.date && filters.date !== 'any')
      )
        await refresh(true)
    },
    [getToken, refresh, query, page, filters?.sort, filters?.date]
  )
  const move = useCallback(
    async (slug: string, projectId: string | null) => {
      await moveFile(getToken, slug, projectId)
      invalidateRemoteLibrary()
      await refresh(true)
    },
    [getToken, refresh]
  )
  const remove = useCallback(
    async (slug: string) => {
      await deleteFile(getToken, slug)
      invalidateRemoteLibrary()
      await refresh(true)
    },
    [getToken, refresh]
  )

  return {
    ...data,
    loading,
    refreshing,
    error,
    refresh,
    rename,
    move,
    remove,
    page,
    setPage,
    total,
    pageSize,
    setPageSize: (size: number) => {
      setPageSize(size)
      setPage(1)
    },
  }
}

/**
 * Remote metadata for the document open in the editor.
 * Uses GET /api/files/:slug (not the full library).
 */
export function useRemoteFile(slug: string | null) {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const [state, setState] = useState<{
    file: RemoteFile | null
    project: Project | null
  }>(EMPTY_FILE)
  const [loading, setLoading] = useState(false)
  const [resolvedSlug, setResolvedSlug] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const reqRef = useRef(0)
  const active = isProjectsEnabled && isLoaded && !!isSignedIn && !!slug

  const refresh = useCallback(
    async () => {
      const req = ++reqRef.current
      if (!active || !slug) {
        setResolvedSlug(null)
        setFileError(null)
        setState((prev) => (prev.file || prev.project ? EMPTY_FILE : prev))
        return
      }
      const had = Boolean(state.file)
      setFileError(null)
      if (!had) setLoading(true)
      try {
        const next = await getFileMeta(getToken, slug)
        if (req !== reqRef.current) return
        setState({ file: next.file, project: next.project })
      } catch (error) {
        if (req === reqRef.current) {
          setState(EMPTY_FILE)
          setFileError(
            isApiError(error) && error.status === 404
              ? null
              : 'Could not load the online title.'
          )
        }
      } finally {
        if (req === reqRef.current) {
          setResolvedSlug(slug)
          setLoading(false)
        }
      }
    },
    // state.file only gates the loading spinner — omit from deps to avoid loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, slug, getToken]
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  const rename = useCallback(
    async (title: string) => {
      if (!slug) return
      await renameFile(getToken, slug, title)
      invalidateRemoteLibrary()
      setState((s) => (s.file ? { ...s, file: { ...s.file, title } } : s))
    },
    [slug, getToken]
  )

  const matchesSlug = state.file?.slug === slug
  return {
    file: matchesSlug ? state.file : null,
    project: matchesSlug ? state.project : null,
    loading: Boolean(active && (loading || resolvedSlug !== slug)),
    error: active && resolvedSlug === slug ? fileError : null,
    refresh,
    rename,
  }
}
