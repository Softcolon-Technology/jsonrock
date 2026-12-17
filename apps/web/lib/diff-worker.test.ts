import test from 'node:test'
import assert from 'node:assert/strict'
import { computeDiffStats } from '../app/diff/diff-worker.ts'

test('line statistics handle empty, identical, added, and removed lines', () => {
  assert.deepEqual(computeDiffStats('', ''), {
    additions: 0,
    deletions: 0,
    unchanged: 0,
    approximate: false,
  })
  assert.deepEqual(computeDiffStats('a\nb', 'a\nb'), {
    additions: 0,
    deletions: 0,
    unchanged: 2,
    approximate: false,
  })
  assert.deepEqual(computeDiffStats('a\nb', 'a\nc'), {
    additions: 1,
    deletions: 1,
    unchanged: 1,
    approximate: false,
  })
  assert.deepEqual(computeDiffStats(' ', '\t'), {
    additions: 1,
    deletions: 1,
    unchanged: 0,
    approximate: false,
  })
})

test('large reordered inputs signal that counts are unavailable', () => {
  const lines = Array.from({ length: 1500 }, (_, i) => `line ${i}`)
  const result = computeDiffStats(
    lines.join('\n'),
    [...lines].reverse().join('\n')
  )
  assert.equal(result.approximate, true)
})
