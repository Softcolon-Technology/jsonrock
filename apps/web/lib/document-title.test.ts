import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickDocumentTitle } from './document-title.ts'

test('the remote name wins even when it is an Untitled placeholder', () => {
  assert.equal(
    pickDocumentTitle('Untitled Text', 'asdasdasd', 'Untitled Text'),
    'Untitled Text'
  )
})

test('local-only and older untitled-prefixed names remain intact', () => {
  assert.equal(
    pickDocumentTitle('Untitled Text', 'Untitled Report', ''),
    'Untitled Report'
  )
  assert.equal(pickDocumentTitle('Untitled Text', '', ''), 'Untitled Text')
})
