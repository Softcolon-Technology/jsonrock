// ─── Diff Stats Web Worker ───────────────────────────────────────────────────
// Line counts run off the main thread. If the edit distance exceeds the
// work limit, callers must show counts as unavailable, never as exact.

export interface DiffStatsResult {
  id: number
  additions: number
  deletions: number
  unchanged: number
  /** True when the work limit was reached and counts must not be displayed. */
  approximate: boolean
}

/** Split into lines without counting a lone trailing newline as an extra line. */
function splitLines(text: string): string[] {
  if (!text) return []
  const lines = text.split('\n')
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

function myersLCSLength(
  a: string[],
  b: string[]
): { lcs: number; approximate: boolean } {
  const n = a.length
  const m = b.length

  if (n === 0 || m === 0) return { lcs: 0, approximate: false }

  const max = n + m
  const MAX_D = Math.min(max, 2000)

  const size = 2 * MAX_D + 3
  const offset = MAX_D + 1
  const v = new Int32Array(size)
  v[offset + 1] = 0

  for (let d = 0; d <= MAX_D; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x: number
      if (k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!)) {
        x = v[offset + k + 1]!
      } else {
        x = v[offset + k - 1]! + 1
      }
      let y = x - k

      while (x < n && y < m && a[x] === b[y]) {
        x++
        y++
      }

      v[offset + k] = x

      if (x >= n && y >= m) {
        return { lcs: (n + m - d) / 2, approximate: false }
      }
    }
  }

  // Never infer equal counts from unordered multiset matches.
  return { lcs: 0, approximate: true }
}

export function computeDiffStats(
  original: string,
  modified: string
): Omit<DiffStatsResult, 'id'> {
  const origLines = splitLines(original)
  const modLines = splitLines(modified)
  const M = origLines.length
  const N = modLines.length

  let prefixLen = 0
  const minLen = Math.min(M, N)
  while (prefixLen < minLen && origLines[prefixLen] === modLines[prefixLen]) {
    prefixLen++
  }

  let suffixLen = 0
  const maxSuffix = minLen - prefixLen
  while (
    suffixLen < maxSuffix &&
    origLines[M - 1 - suffixLen] === modLines[N - 1 - suffixLen]
  ) {
    suffixLen++
  }

  const common = prefixLen + suffixLen
  const a = origLines.slice(prefixLen, M - suffixLen)
  const b = modLines.slice(prefixLen, N - suffixLen)

  if (a.length === 0 && b.length === 0) {
    return { additions: 0, deletions: 0, unchanged: M, approximate: false }
  }

  if (a.length === 0) {
    return {
      additions: b.length,
      deletions: 0,
      unchanged: common,
      approximate: false,
    }
  }

  if (b.length === 0) {
    return {
      additions: 0,
      deletions: a.length,
      unchanged: common,
      approximate: false,
    }
  }

  const { lcs: middleLCS, approximate } = myersLCSLength(a, b)
  const unchanged = common + middleLCS
  const deletions = M - unchanged
  const additions = N - unchanged

  return {
    additions: Math.max(0, additions),
    deletions: Math.max(0, deletions),
    unchanged: Math.max(0, unchanged),
    approximate,
  }
}

if (typeof self !== 'undefined')
  self.onmessage = (
    e: MessageEvent<{ id: number; original: string; modified: string }>
  ) => {
    const { id, original, modified } = e.data
    const stats = computeDiffStats(original, modified)
    const result: DiffStatsResult = { id, ...stats }
    self.postMessage(result)
  }
