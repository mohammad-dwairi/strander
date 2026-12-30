import { expect, it } from 'vitest'

import { reachOf } from '../line-dragging'

it.each([
  ['down', 5, 7, { from: 5, to: 7 }],
  ['up', 7, 5, { from: 5, to: 7 }],
  ['nowhere', 5, 5, { from: 5, to: 5 }],
  ['past the last one that can be taken', 6, 20, { from: 6, to: 9 }],
  ['before the first one', 6, 1, { from: 4, to: 6 }],
  ['to a place that can be taken again, behind one that cannot', 8, 13, { from: 8, to: 9 }]
])('should take the lines of a drag %s', (_, start, pointed, lines) => {
  expect(reachOf(start, pointed, (line) => (line >= 4 && line <= 9) || line >= 12)).toEqual(lines)
})
