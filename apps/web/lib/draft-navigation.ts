import type { ShareType } from '../app/iterface'
import { formatJsonLosslessly } from './lossless-json'

/** Navigation only: selecting a type never persists a document. */
export function draftUrl(type: ShareType, projectId?: string | null): string {
  const base = type === 'json' ? '/editor' : `/editor/${type}`
  const query = new URLSearchParams({ draft: crypto.randomUUID() })
  if (projectId) query.set('projectId', projectId)
  return `${base}?${query}`
}

export function meaningfulContentChange(
  baseline: string,
  current: string,
  type?: ShareType
): boolean {
  const normalize = (value: string) => value.replace(/\r\n/g, '\n').trim()
  if (type === 'json') {
    try {
      return (
        formatJsonLosslessly(baseline, null).formatted !==
        formatJsonLosslessly(current, null).formatted
      )
    } catch {
      // Invalid drafts still need a discard warning; Save validates separately.
    }
  }
  if (
    type === 'text' &&
    !normalize(baseline) &&
    !current.replace(/<[^>]*>/g, '').trim()
  )
    return false
  return (
    normalize(current).length > 0 && normalize(baseline) !== normalize(current)
  )
}
