import { formatJsonLosslessly } from './lossless-json.ts'

export interface StructuredChange {
  location: string
  kind: 'added' | 'removed' | 'changed'
  before?: string
  after?: string
}

const display = (value: unknown) => JSON.stringify(value)

/** JSON mode deliberately rejects inputs that JavaScript cannot represent faithfully. */
export function compareJsonStructure(
  left: string,
  right: string
): StructuredChange[] {
  for (const [side, source] of [
    ['Original', left],
    ['Modified', right],
  ] as const) {
    try {
      const result = formatJsonLosslessly(source)
      if (result.warnings.length) throw new Error(result.warnings.join(' '))
    } catch (error) {
      throw new Error(
        `${side}: ${error instanceof Error ? error.message : 'Invalid JSON'}`
      )
    }
  }
  const changes: StructuredChange[] = []
  const walk = (a: unknown, b: unknown, path: string) => {
    if (Object.is(a, b)) return
    if (Array.isArray(a) && Array.isArray(b)) {
      const n = Math.max(a.length, b.length)
      for (let i = 0; i < n; i++) {
        const p = `${path}[${i}]`
        if (i >= a.length)
          changes.push({ location: p, kind: 'added', after: display(b[i]) })
        else if (i >= b.length)
          changes.push({ location: p, kind: 'removed', before: display(a[i]) })
        else walk(a[i], b[i], p)
      }
      return
    }
    if (
      a &&
      b &&
      typeof a === 'object' &&
      typeof b === 'object' &&
      !Array.isArray(a) &&
      !Array.isArray(b)
    ) {
      const leftObject = a as Record<string, unknown>
      const rightObject = b as Record<string, unknown>
      for (const key of new Set([
        ...Object.keys(leftObject),
        ...Object.keys(rightObject),
      ])) {
        const p = `${path}[${JSON.stringify(key)}]`
        if (!Object.hasOwn(leftObject, key))
          changes.push({
            location: p,
            kind: 'added',
            after: display(rightObject[key]),
          })
        else if (!Object.hasOwn(rightObject, key))
          changes.push({
            location: p,
            kind: 'removed',
            before: display(leftObject[key]),
          })
        else walk(leftObject[key], rightObject[key], p)
      }
      return
    }
    changes.push({
      location: path,
      kind: 'changed',
      before: display(a),
      after: display(b),
    })
  }
  walk(JSON.parse(left), JSON.parse(right), '$')
  return changes
}

export function parseCsv(source: string): string[][] {
  if (!source) return []
  const rows: string[][] = []
  let row: string[] = [],
    field = '',
    inQuotes = false,
    afterQuote = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!
    if (inQuotes) {
      if (c === '"' && source[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') {
        inQuotes = false
        afterQuote = true
      } else field += c
    } else if (c === '"') {
      if (field || afterQuote) throw new Error('Unexpected quote in CSV field')
      inQuotes = true
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(field)
      field = ''
      afterQuote = false
      if (c !== ',') {
        rows.push(row)
        row = []
        if (c === '\r' && source[i + 1] === '\n') i++
      }
    } else {
      if (afterQuote)
        throw new Error('Unexpected character after closing CSV quote')
      field += c
    }
  }
  if (inQuotes) throw new Error('Unclosed quoted CSV field')
  if (row.length || field || afterQuote || !/[\r\n]$/.test(source)) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/** Position-based CSV comparison; headers are treated as the first row. */
export function compareCsv(left: string, right: string): StructuredChange[] {
  let a: string[][], b: string[][]
  try {
    a = parseCsv(left)
  } catch (e) {
    throw new Error(`Original: ${(e as Error).message}`)
  }
  try {
    b = parseCsv(right)
  } catch (e) {
    throw new Error(`Modified: ${(e as Error).message}`)
  }
  const changes: StructuredChange[] = []
  for (let r = 0; r < Math.max(a.length, b.length); r++) {
    const before = a[r] ?? [],
      after = b[r] ?? []
    for (let c = 0; c < Math.max(before.length, after.length); c++) {
      const location = `Row ${r + 1}, column ${c + 1}`
      if (c >= before.length)
        changes.push({ location, kind: 'added', after: after[c] })
      else if (c >= after.length)
        changes.push({ location, kind: 'removed', before: before[c] })
      else if (before[c] !== after[c])
        changes.push({
          location,
          kind: 'changed',
          before: before[c],
          after: after[c],
        })
    }
  }
  return changes
}
