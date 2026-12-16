import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compareCsv,
  compareJsonStructure,
  parseCsv,
} from './diff-structured.ts'

test('JSON mode compares nested values and ignores object key order', () => {
  assert.deepEqual(compareJsonStructure('{"a":1,"b":2}', '{"b":2,"a":1}'), [])
  assert.deepEqual(
    compareJsonStructure('{"a":[1,{"x":true}]}', '{"a":[1,{"x":null},3]}'),
    [
      {
        location: '$["a"][1]["x"]',
        kind: 'changed',
        before: 'true',
        after: 'null',
      },
      { location: '$["a"][2]', kind: 'added', after: '3' },
    ]
  )
})

test('JSON mode rejects invalid and lossy numbers and duplicate keys', () => {
  for (const bad of [
    '{"a":}',
    '{"n":9007199254740993}',
    '{"v":1e400}',
    '{"k":1,"\\u006b":2}',
  ]) {
    assert.throws(() => compareJsonStructure(bad, '{}'), /Original:/)
  }
})

test('CSV parser handles quotes, newlines, escaped quotes, and empty values', () => {
  assert.deepEqual(parseCsv('name,note\r\n"a,b","line 1\nline ""2"""\r\n'), [
    ['name', 'note'],
    ['a,b', 'line 1\nline "2"'],
  ])
  assert.deepEqual(parseCsv('a,'), [['a', '']])
  assert.throws(() => parseCsv('"unterminated'), /Unclosed/)
})

test('CSV reports cells by positional row and column', () => {
  assert.deepEqual(compareCsv('a,b\n1,2', 'a,b\n1,3\n4,5'), [
    { location: 'Row 2, column 2', kind: 'changed', before: '2', after: '3' },
    { location: 'Row 3, column 1', kind: 'added', after: '4' },
    { location: 'Row 3, column 2', kind: 'added', after: '5' },
  ])
})

test('Unicode and whitespace remain significant', () => {
  assert.equal(
    compareCsv('ગુજરાતી,हिन्दी,你好,😀', 'ગુજરાતી,हिन्दी,你好,😃').length,
    1
  )
  assert.equal(compareCsv('a, b', 'a,b').length, 1)
})
