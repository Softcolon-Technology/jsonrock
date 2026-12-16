export type JsonTokenKind = 'punctuation' | 'string' | 'number' | 'literal'

export interface JsonToken {
  kind: JsonTokenKind
  raw: string
  start: number
  end: number
}

export interface JsonFormatResult {
  formatted: string
  tokens: readonly JsonToken[]
  warnings: readonly string[]
}

export class JsonFormatError extends Error {
  readonly offset: number
  readonly line: number
  readonly column: number

  constructor(message: string, source: string, offset: number) {
    const safeOffset = Math.max(0, Math.min(offset, source.length))
    const before = source.slice(0, safeOffset)
    const lines = before.split('\n')
    const line = lines.length
    const column = (lines.at(-1)?.length ?? 0) + 1
    super(`${message} at line ${line}, column ${column}`)
    this.name = 'JsonFormatError'
    this.offset = safeOffset
    this.line = line
    this.column = column
  }
}

const isWhitespace = (character: string) =>
  character === ' ' ||
  character === '\t' ||
  character === '\n' ||
  character === '\r'

const isDigit = (character: string | undefined) =>
  character !== undefined && character >= '0' && character <= '9'

const isHexDigit = (character: string | undefined) =>
  character !== undefined && /^[0-9a-fA-F]$/.test(character)

function tokenizeJson(source: string): JsonToken[] {
  const tokens: JsonToken[] = []
  let index = 0

  const fail = (message: string, offset = index): never => {
    throw new JsonFormatError(message, source, offset)
  }

  while (index < source.length) {
    if (isWhitespace(source[index]!)) {
      index += 1
      continue
    }

    const start = index
    const character = source[index]!

    if ('{}[],:'.includes(character)) {
      index += 1
      tokens.push({
        kind: 'punctuation',
        raw: character,
        start,
        end: index,
      })
      continue
    }

    if (character === '"') {
      index += 1
      let closed = false
      while (index < source.length) {
        const current = source[index]!
        if (current === '"') {
          index += 1
          closed = true
          break
        }
        if (current.charCodeAt(0) <= 0x1f) {
          fail('Unescaped control character in string', index)
        }
        if (current === '\\') {
          const escapeOffset = index
          index += 1
          const escaped = source[index]
          if (escaped === undefined) {
            throw new JsonFormatError(
              'Unterminated escape sequence',
              source,
              escapeOffset
            )
          }
          if ('"\\/bfnrt'.includes(escaped)) {
            index += 1
            continue
          }
          if (escaped !== 'u') {
            fail('Invalid escape sequence', escapeOffset)
          }
          for (let digit = 1; digit <= 4; digit += 1) {
            if (!isHexDigit(source[index + digit])) {
              fail('Invalid Unicode escape sequence', escapeOffset)
            }
          }
          index += 5
          continue
        }
        index += 1
      }
      if (!closed) fail('Unterminated string', start)
      tokens.push({
        kind: 'string',
        raw: source.slice(start, index),
        start,
        end: index,
      })
      continue
    }

    if (character === '-' || isDigit(character)) {
      if (character === '-') {
        index += 1
        if (!isDigit(source[index])) fail('Expected a digit after minus sign')
      }

      if (source[index] === '0') {
        index += 1
        if (isDigit(source[index])) {
          fail('Leading zeroes are not allowed in JSON numbers', index)
        }
      } else {
        if (!isDigit(source[index]) || source[index] === '0') {
          fail('Invalid JSON number')
        }
        while (isDigit(source[index])) index += 1
      }

      if (source[index] === '.') {
        index += 1
        if (!isDigit(source[index])) {
          fail('Expected a digit after the decimal point')
        }
        while (isDigit(source[index])) index += 1
      }

      if (source[index] === 'e' || source[index] === 'E') {
        index += 1
        if (source[index] === '+' || source[index] === '-') index += 1
        if (!isDigit(source[index])) fail('Expected a digit in the exponent')
        while (isDigit(source[index])) index += 1
      }

      tokens.push({
        kind: 'number',
        raw: source.slice(start, index),
        start,
        end: index,
      })
      continue
    }

    const literal = ['true', 'false', 'null'].find((candidate) =>
      source.startsWith(candidate, index)
    )
    if (literal) {
      index += literal.length
      tokens.push({
        kind: 'literal',
        raw: literal,
        start,
        end: index,
      })
      continue
    }

    fail(`Unexpected character ${JSON.stringify(character)}`)
  }

  if (tokens.length === 0) {
    throw new JsonFormatError('Expected a JSON value', source, 0)
  }

  return tokens
}

function decodeJsonString(raw: string): string {
  let result = ''
  for (let index = 1; index < raw.length - 1; index += 1) {
    const character = raw[index]!
    if (character !== '\\') {
      result += character
      continue
    }
    index += 1
    const escaped = raw[index]!
    const simpleEscapes: Record<string, string> = {
      '"': '"',
      '\\': '\\',
      '/': '/',
      b: '\b',
      f: '\f',
      n: '\n',
      r: '\r',
      t: '\t',
    }
    if (escaped !== 'u') {
      result += simpleEscapes[escaped]!
      continue
    }
    const codeUnit = Number.parseInt(raw.slice(index + 1, index + 5), 16)
    result += String.fromCharCode(codeUnit)
    index += 4
  }
  return result
}

interface ExactDecimal {
  numerator: bigint
  denominator: bigint
}

function decimalToFraction(raw: string): ExactDecimal | null {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw)
  if (!match) return null
  const digits = `${match[2]}${match[3] ?? ''}`.replace(/^0+(?=\d)/, '')
  if (digits.length > 1_000) return null
  const exponent = Number(match[4] ?? 0) - (match[3]?.length ?? 0)
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 1_000) {
    return null
  }
  const sign = match[1] === '-' ? -1n : 1n
  const coefficient = sign * BigInt(digits)
  if (exponent >= 0) {
    return { numerator: coefficient * 10n ** BigInt(exponent), denominator: 1n }
  }
  return { numerator: coefficient, denominator: 10n ** BigInt(-exponent) }
}

function isNumberRepresentationRisk(raw: string): boolean {
  const value = Number(raw)
  if (Object.is(value, -0)) return true
  if (!Number.isFinite(value)) return true
  if (value === 0 && /[1-9]/.test(raw.split(/[eE]/, 1)[0]!)) return true

  const exact = decimalToFraction(raw)
  const represented = decimalToFraction(String(value))
  if (!exact || !represented) return true
  return (
    exact.numerator * represented.denominator !==
    represented.numerator * exact.denominator
  )
}

function validateTokens(source: string, tokens: readonly JsonToken[]) {
  let index = 0
  let repeatedKeys = 0
  let riskyNumbers = 0

  const current = () => tokens[index]
  const fail = (message: string, token = current()): never => {
    throw new JsonFormatError(message, source, token?.start ?? source.length)
  }
  const consume = (raw?: string): JsonToken => {
    const token = current()
    if (!token) {
      throw new JsonFormatError(
        raw ? `Expected ${JSON.stringify(raw)}` : 'Expected a JSON value',
        source,
        source.length
      )
    }
    if (raw !== undefined && token.raw !== raw) {
      fail(raw ? `Expected ${JSON.stringify(raw)}` : 'Expected a JSON value')
    }
    index += 1
    return token
  }

  const parseValue = (): void => {
    const token = current()
    if (!token) {
      throw new JsonFormatError('Expected a JSON value', source, source.length)
    }
    if (token.kind === 'string' || token.kind === 'literal') {
      consume()
      return
    }
    if (token.kind === 'number') {
      if (isNumberRepresentationRisk(token.raw)) riskyNumbers += 1
      consume()
      return
    }
    if (token.raw === '[') {
      consume('[')
      if (current()?.raw === ']') {
        consume(']')
        return
      }
      while (true) {
        parseValue()
        if (current()?.raw === ']') {
          consume(']')
          return
        }
        consume(',')
      }
    }
    if (token.raw === '{') {
      consume('{')
      if (current()?.raw === '}') {
        consume('}')
        return
      }
      const keys = new Set<string>()
      while (true) {
        const key = current()
        if (!key) {
          throw new JsonFormatError(
            'Expected a quoted property name',
            source,
            source.length
          )
        }
        if (key.kind !== 'string') {
          throw new JsonFormatError(
            'Expected a quoted property name',
            source,
            key.start
          )
        }
        consume()
        const decodedKey = decodeJsonString(key.raw)
        if (keys.has(decodedKey)) repeatedKeys += 1
        keys.add(decodedKey)
        consume(':')
        parseValue()
        if (current()?.raw === '}') {
          consume('}')
          return
        }
        consume(',')
      }
    }
    fail('Expected a JSON value', token)
  }

  parseValue()
  if (index !== tokens.length) fail('Unexpected token after the JSON value')

  const warnings: string[] = []
  if (repeatedKeys > 0) {
    warnings.push(
      'Repeated property names are preserved by formatting, but Graph and Tree cannot represent every occurrence.'
    )
  }
  if (riskyNumbers > 0) {
    warnings.push(
      'One or more numbers cannot be represented exactly as JavaScript numbers. Formatter output is lossless; Graph and Tree may be approximate.'
    )
  }
  return warnings
}

function renderTokens(
  tokens: readonly JsonToken[],
  indentation: number | null
) {
  if (indentation === null) return tokens.map((token) => token.raw).join('')

  const indentUnit = ' '.repeat(Math.max(0, Math.min(indentation, 10)))
  let depth = 0
  let output = ''

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!
    const previous = tokens[index - 1]
    const next = tokens[index + 1]

    if (token.raw === '{' || token.raw === '[') {
      output += token.raw
      depth += 1
      if (next && next.raw !== '}' && next.raw !== ']') {
        output += `\n${indentUnit.repeat(depth)}`
      }
      continue
    }
    if (token.raw === '}' || token.raw === ']') {
      depth -= 1
      if (previous && previous.raw !== '{' && previous.raw !== '[') {
        output += `\n${indentUnit.repeat(depth)}`
      }
      output += token.raw
      continue
    }
    if (token.raw === ',') {
      output += `,\n${indentUnit.repeat(depth)}`
      continue
    }
    if (token.raw === ':') {
      output += ': '
      continue
    }
    output += token.raw
  }

  return output
}

/**
 * Validates and formats JSON without converting it to JavaScript values.
 * Only whitespace outside string tokens is changed.
 */
export function formatJsonLosslessly(
  source: string,
  indentation: number | null = 2
): JsonFormatResult {
  const tokens = tokenizeJson(source)
  const warnings = validateTokens(source, tokens)
  return {
    formatted: renderTokens(tokens, indentation),
    tokens,
    warnings,
  }
}

export function inspectJsonRepresentation(source: string): readonly string[] {
  const tokens = tokenizeJson(source)
  return validateTokens(source, tokens)
}

export function formatJsonPairLosslessly(
  left: string,
  right: string,
  indentation: number | null = 2
): readonly [JsonFormatResult, JsonFormatResult] {
  const formattedLeft = formatJsonLosslessly(left, indentation)
  const formattedRight = formatJsonLosslessly(right, indentation)
  return [formattedLeft, formattedRight]
}
