import assert from 'node:assert/strict'
import test from 'node:test'
import { serializeTreeProperty, serializeTreeValue } from './tree-copy.ts'

test('Copy JSON returns standalone JSON for root and child values', () => {
  const values = [
    { nested: { value: 1 } },
    [1, null, {}, []],
    'scalar',
    0,
    false,
    null,
    {},
    [],
  ]

  for (const value of values) {
    const copied = serializeTreeValue(value)
    assert.deepEqual(JSON.parse(copied), value)
    assert.equal(copied, JSON.stringify(value))
  }
})

test('Copy property safely serializes unusual keys as one-member objects', () => {
  const keys = ['quote"key', 'back\\slash', 'a.b', 'two words', 'यूनिकोड']
  for (const key of keys) {
    const copied = serializeTreeProperty(key, { child: null })
    assert.deepEqual(JSON.parse(copied), { [key]: { child: null } })
    assert.equal(copied, JSON.stringify({ [key]: { child: null } }))
  }
})

test('array item values remain values and properties remain distinct', () => {
  assert.equal(serializeTreeValue('item'), '"item"')
  assert.equal(serializeTreeProperty('0', 'item'), '{"0":"item"}')
})
