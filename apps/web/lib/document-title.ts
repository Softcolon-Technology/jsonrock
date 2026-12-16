/** A saved file's server name is shared across devices; its local cache is not. */
export function pickDocumentTitle(
  fallback: string,
  local: string,
  remote: string
): string {
  return remote.trim() || local.trim() || fallback
}
