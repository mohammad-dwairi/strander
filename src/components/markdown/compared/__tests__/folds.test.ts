import { expect, it } from 'vitest'

import { foldedBlocks } from '../folds'

const block = (sign: string) => ({ isChanged: sign === 'x', nodes: [] })

/** Each block that is in sight by its place, and each fold by how many it has. */
const drawn = (blocks: string, opened: number[] = []) =>
  foldedBlocks([...blocks].map(block), new Set(opened)).map((row) =>
    row.is === 'fold' ? `(${row.count})` : `${row.at}`
  )

it.each([
  ['-----x', ['(4)', '4', '5']],
  ['x-----x', ['0', '1', '(3)', '5', '6']],
  ['x---x', ['0', '1', '2', '3', '4']],
  ['x-', ['0', '1']],
  ['', []]
])('should fold what is far from a change in %j', (blocks, expected) => {
  expect(drawn(blocks)).toEqual(expected)
})

it('should show a fold that was opened', () => {
  expect(drawn('-----x', [0])).toEqual(['0', '1', '2', '3', '4', '5'])
})
