'use client'

import { useAuth } from '@clerk/nextjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isApiError } from '@/lib/api/client'
import { deleteFile, moveFile, renameFile } from '@/lib/api/files'
import { invalidateRemoteLibrary } from '@/lib/api/library-cache'
import { createProject, listProjects } from '@/lib/api/projects'
import { deleteLocalDocumentBySlug } from '@/lib/local-docs'
import { getSocket } from '@/lib/socket'
import {
  normalizeProject,
  type FileLabel,
  type LibraryData,
  type Project,
  type RemoteFile,
} from '@/types/library'

const EMPTY: LibraryData = { standalone: [], projects: [] }

export function errorMessage(error: unknown, fallback: string): string {
  if (isApiError(error) || error instanceof Error) return error.message
  return fallback
}

export function useLibrary() {
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const cacheKey = userId ?? ''
  // The in-memory cache is browser-local and may differ from the server's.
  // Hydrate with the same initial tree on both sides, then read it in refresh.
  const [data, setData] = useState<LibraryData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasDataRef = useRef(false)
  hasDataRef.current = data.standalone.length > 0 || data.projects.length > 0

  const refresh = useCallback(
    async (force = false) => {
      setError(null)
      if (force || hasDataRef.current) setRefreshing(true)
      else setLoading(true)
      try {
        const lib = await listProjects(getToken)
        setData((current) => ({ ...current, projects: lib.projects }))
      } catch (e) {
        setError(errorMessage(e, 'Could not load your library'))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [getToken]
  )

  useEffect(() => {
    if (!isLoaded) return
    if (!isSignedIn) {
      setLoading(false)
      return
    }
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, cacheKey])

  // Keep pending-invite badges on project cards in sync when someone accepts.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    const socket = getSocket()
    const onInviteResolved = (payload: unknown) => {
      if (!payload || typeof payload !== 'object') return
      const p = payload as { projectId?: string; status?: string }
      if (typeof p.projectId !== 'string') return

      setData((d) => ({
        ...d,
        projects: d.projects.map((proj) =>
          proj.id === p.projectId
            ? {
                ...proj,
                pendingInviteCount: Math.max(
                  0,
                  (proj.pendingInviteCount ?? 1) - 1
                ),
              }
            : proj
        ),
      }))

      if (p.status === 'accepted') {
        invalidateRemoteLibrary()
        void refresh(true)
      }
    }
    socket.on('project-invite-resolved', onInviteResolved)
    return () => {
      socket.off('project-invite-resolved', onInviteResolved)
    }
  }, [isLoaded, isSignedIn, refresh])

  const rename = useCallback(
    async (slug: string, title: string) => {
      const result = await renameFile(getToken, slug, title)
      invalidateRemoteLibrary()
      return result.file
    },
    [getToken]
  )

  const move = useCallback(
    async (slug: string, projectId: string | null) => {
      await moveFile(getToken, slug, projectId)
      invalidateRemoteLibrary()
      // Optimistic: drop from standalone; soft-refresh for project counts.
      setData((d) => ({
        ...d,
        standalone: d.standalone.filter((f) => f.slug !== slug),
      }))
      setRefreshing(true)
      try {
        const lib = await listProjects(getToken)
        setData({
          standalone: [],
          projects: lib.projects,
        })
      } finally {
        setRefreshing(false)
      }
    },
    [getToken]
  )

  /** Deletes the remote copy, then the local IndexedDB copy. */
  const remove = useCallback(
    async (slug: string) => {
      await deleteFile(getToken, slug)
      await deleteLocalDocumentBySlug(slug).catch(() => undefined)
      invalidateRemoteLibrary()
      setData((d) => ({
        ...d,
        standalone: d.standalone.filter((f) => f.slug !== slug),
      }))
    },
    [getToken]
  )

  const addProject = useCallback(
    async (name: string): Promise<Project> => {
      const { project } = await createProject(getToken, name)
      const normalized = normalizeProject(project)
      invalidateRemoteLibrary()
      setData((d) => ({ ...d, projects: [normalized, ...d.projects] }))
      return normalized
    },
    [getToken]
  )

  const prependStandalone = useCallback((file: RemoteFile) => {
    invalidateRemoteLibrary()
    setData((d) => {
      if (d.standalone.some((f) => f.slug === file.slug)) return d
      return { ...d, standalone: [file, ...d.standalone] }
    })
  }, [])

  const patchFileLabels = useCallback((slug: string, labels: FileLabel[]) => {
    setData((d) => ({
      ...d,
      standalone: d.standalone.map((f) =>
        f.slug === slug ? { ...f, labels } : f
      ),
    }))
  }, [])

  return {
    ...data,
    loading,
    refreshing,
    error,
    refresh,
    rename,
    move,
    remove,
    createProject: addProject,
    prependStandalone,
    patchFileLabels,
  }
}
