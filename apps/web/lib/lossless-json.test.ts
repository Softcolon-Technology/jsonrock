import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatJsonLosslessly,
  formatJsonPairLosslessly,
  JsonFormatError,
} from './lossless-json.ts'

// Independent oracle: scan source lexemes while ignoring only whitespace that
// occurs outside strings. It does not call the production tokenizer/parser.
function sourceTokens(source: string): string[] {
  const tokens: string[] = []
  let index = 0
  while (index < source.length) {
    if (' \t\r\n'.includes(source[index]!)) {
      index += 1
      continue
    }
    if ('{}[],:'.includes(source[index]!)) {
      tokens.push(source[index]!)
      index += 1
      continue
    }
    if (source[index] === '"') {
      const start = index++
      while (index < source.length) {
        if (source[index] === '\\') {
          index += 2
          continue
        }
        if (source[index++] === '"') break
      }
      tokens.push(source.slice(start, index))
      continue
    }
    const start = index
    while (index < source.length && !' \t\r\n{}[],:'.includes(source[index]!)) {
      index += 1
    }
    tokens.push(source.slice(start, index))
  }
  return tokens
}

function assertTokenPreserving(source: string, indentation: number | null = 2) {
  const result = formatJsonLosslessly(source, indentation)
  assert.deepEqual(sourceTokens(result.formatted), sourceTokens(source))
  return result
}

test('preserves ordered tokens, number lexemes, keys, escapes, and string spaces', () => {
  const cases = [
    String.raw`{"id":9007199254740993,"overflow":1e400,"zero":-0,"tiny":1e-400}`,
    String.raw`{"k":1,"\u006B":2,"escaped":"line\nnext","spaces":" A  B "}`,
    String.raw`{"unicode":"नमस्ते 🌍","2":"b","1":"a"}`,
    String.raw`[true,false,null,-12.3400e+05,"\\\"",{},[]]`,
    String.raw`"top-level\nstring"`,
    '42',
    'null',
  ]

  for (const source of cases) {
    assertTokenPreserving(source)
    assertTokenPreserving(source, null)
  }
})

test('paired Diff regressions remain different after formatting', () => {
  const pairs = [
    ['{"id":9007199254740992}', '{"id":9007199254740993}'],
    ['{"v":1e400}', '{"v":null}'],
    [String.raw`{"k":1,"\u006B":2}`, '{"k":2}'],
    ['{"2":"b","1":"a"}', '{"1":"a","2":"b"}'],
  ] as const

  for (const [left, right] of pairs) {
    const [formattedLeft, formattedRight] = formatJsonPairLosslessly(
      left,
      right
    )
    assert.notEqual(formattedLeft.formatted, formattedRight.formatted)
    assert.deepEqual(sourceTokens(formattedLeft.formatted), sourceTokens(left))
    assert.deepEqual(
      sourceTokens(formattedRight.formatted),
      sourceTokens(right)
    )
  }
})

test('differently indented controls match and preserve string whitespace', () => {
  const [left, right] = formatJsonPairLosslessly(
    '{\n  "s": " A  B "\n}',
    '{ "s" : " A  B " }'
  )
  assert.equal(left.formatted, right.formatted)
  assert.match(left.formatted, /" A {2}B "/)
})

test('malformed JSON reports location and pair formatting is atomic', () => {
  const malformed = ['{"a":}', '{"a":1,}', '[1 2]', '01', '"bad\nstring"']
  for (const source of malformed) {
    assert.throws(() => formatJsonLosslessly(source), JsonFormatError)
  }

  const originals = ['{"ok": 1}', '{"broken":}'] as const
  let displayed: string[] = [...originals]
  assert.throws(() => {
    const [left, right] = formatJsonPairLosslessly(originals[0], originals[1])
    displayed = [left.formatted, right.formatted]
  }, JsonFormatError)
  assert.deepEqual(displayed, originals)
})

test('warns without normalizing duplicate keys or risky numbers', () => {
  const source = String.raw`{"k":1,"\u006B":2,"n":9007199254740993}`
  const result = assertTokenPreserving(source)
  assert.equal(result.warnings.length, 2)
  assert.match(result.formatted, /"\\u006B"/)
  assert.match(result.formatted, /9007199254740993/)
})
