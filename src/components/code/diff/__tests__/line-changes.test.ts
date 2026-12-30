import { Chunk } from '@codemirror/merge'
import { Text } from '@codemirror/state'
import { expect, test } from 'vitest'

import { changeOfLine } from '../line-changes'

const changesOf = (before: string, after: string) => {
  const docs = { a: Text.of(before.split('\n')), b: Text.of(after.split('\n')) }
  const [chunk] = Chunk.build(docs.a, docs.b)
  return after.split('\n').map((_, at) => changeOfLine(chunk, 'b', at, docs).change)
}

test('calls every line of a new file added, also without a line break at its end', () => {
  expect(changesOf('', 'one\ntwo')).toEqual(['added', 'added'])
})

test('tells a new line from the changed one beside it', () => {
  expect(changesOf('const price = 1', 'const price = 2\nlog(price)')).toEqual(['modified', 'added'])
})
