'use client'

import { useCallback, useEffect, useState } from 'react'
import { pickDocumentTitle } from '@/lib/document-title'
import {
  DEFAULT_DOCUMENT_TITLE,
  getLocalDocumentBySlug,
  syncTitle,
  type LocalDocumentType,
} from '@/lib/local-docs'

export interface UseDocumentTitleOptions {
  /** Re-read the local title whenever a save finishes (auto-derived titles change). */
  isSaving?: boolean
  /** Remote rename (PATCH /api/share/:slug) when the doc is a remote file the user may edit. */
  remoteRename?: ((title: string) => Promise<void>) | null
  /** Remote file title, shown when there is no local (IndexedDB) copy yet. */
  remoteTitle?: string | null
  /**
   * True once GET /api/files/:slug has settled and a remote file exists.
   * Used to backfill remote "Untitled" from a meaningful local name.
   */
  /** Remote metadata or authentication is still resolving. */
  remoteLoading?: boolean
}

const PENDING_TITLE_KEY = 'jr-pending-doc-title'

function pendingTitleKey() {
  const draft =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('draft')
      : null
  return draft ? `${PENDING_TITLE_KEY}:${draft}` : PENDING_TITLE_KEY
}

export function readPendingDocumentTitle(): string | null {
  return readPendingTitle()
}

function readPendingTitle(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const v = sessionStorage.getItem(pendingTitleKey())
    return v?.trim() || null
  } catch {
    return null
  }
}

export function writePendingTitle(title: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (!title) sessionStorage.removeItem(pendingTitleKey())
    else sessionStorage.setItem(pendingTitleKey(), title)
    window.dispatchEvent(
      new CustomEvent('jsonrock-draft-title-change', { detail: title })
    )
  } catch {
    // ignore
  }
}

/** Consume and clear a title typed before the document had a slug. */
export function takePendingDocumentTitle(): string | null {
  const t = readPendingTitle()
  writePendingTitle(null)
  return t
}

function pickDisplayTitle(
  type: LocalDocumentType,
  local: string,
  remote: string
): string {
  const fallback = DEFAULT_DOCUMENT_TITLE[type]
  return pickDocumentTitle(fallback, local, remote)
}

/**
 * Title of the open document. Titles live in IndexedDB (never sent in the E2EE
 * payload); a remote rename, when available, is applied first and then mirrored locally.
 */
export function useDocumentTitle(
  slug: string | null,
  type: LocalDocumentType,
  {
    isSaving = false,
    remoteRename = null,
    remoteTitle = null,
    remoteLoading = false,
  }: UseDocumentTitleOptions = {}
) {
  const fallback = DEFAULT_DOCUMENT_TITLE[type]
  const [title, setTitle] = useState<string>(fallback)
  const [resolvedSlug, setResolvedSlug] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) {
      setTitle(readPendingTitle() || fallback)
      setResolvedSlug(null)
      return
    }
    let cancelled = false
    getLocalDocumentBySlug(slug)
      .then((record) => {
        if (cancelled) return
        const local = record?.title?.trim() || ''
        const remote = remoteTitle?.trim() || ''
        setTitle(pickDisplayTitle(type, local, remote))
        setResolvedSlug(slug)
      })
      .catch(() => {
        if (!cancelled) {
          const remote = remoteTitle?.trim() || ''
          setTitle(pickDisplayTitle(type, '', remote))
          setResolvedSlug(slug)
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug, type, fallback, isSaving, remoteTitle])

  /** Throws when the remote rename fails (local copy is left untouched). */
  const rename = useCallback(
    async (next: string) => {
      const trimmed = next.trim()
      if (!trimmed) return
      if (!slug) {
        // Draft name until the first save creates a slug.
        writePendingTitle(trimmed)
        setTitle(trimmed)
        return
      }
      if (remoteRename) await remoteRename(trimmed)
      if (remoteRename) {
        // A failed local cache write must not turn a successful remote rename into
        // an apparent failure (and prompt a second remote rename).
        try {
          await syncTitle(slug, trimmed)
        } catch {
          /* local cache unavailable */
        }
      } else {
        await syncTitle(slug, trimmed)
      }
      setTitle(trimmed)
      writePendingTitle(null)
    },
    [slug, remoteRename]
  )

  const displayTitle = slug && remoteTitle ? remoteTitle.trim() : title

  // Browser tab title — matches layout template `%s | JsonRock`.
  useEffect(() => {
    if (typeof document === 'undefined') return
    const previous = document.title
    document.title = `${displayTitle} | JsonRock`
    return () => {
      document.title = previous
    }
  }, [displayTitle])

  // Editable even before first save (draft title); remote persist waits for a slug.
  return {
    title: displayTitle,
    rename,
    canRename: true,
    isTitleLoading: Boolean(slug && (remoteLoading || resolvedSlug !== slug)),
  }
}
