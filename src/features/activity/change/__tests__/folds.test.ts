import { expect, it } from 'vitest'

import type { Row } from '@records/activity'
import { foldedSides, type Piece } from '../folds'

/** Letters that stayed the same, and with a sign before them those that did not. */
const rows = (letters: string): Row[] =>
  letters.split(' ').map((text) => ({ text: text.replace('!', ''), isChanged: text.startsWith('!') }))

const words = (pieces: readonly Piece[]) =>
  pieces.map((piece) => (piece.is === 'row' ? piece.row.text : `${piece.count} from ${piece.key}`)).join(' ')

const before = rows('a b c d e f !old g h i j')
const after = rows('a b c d e f g !new h i j')

it('should fold what stayed the same far from a change, at the same rows on both sides', () => {
  const sides = foldedSides(before, after, new Set())

  expect(words(sides.before)).toBe('4 from 0 e f old g h i j')
  expect(words(sides.after)).toBe('4 from 0 e f g new h i j')
})

it('should open on both sides what the person opened', () => {
  const sides = foldedSides(before, after, new Set([0]))

  expect(words(sides.before)).toBe('a b c d e f old g h i j')
  expect(words(sides.after)).toBe('a b c d e f g new h i j')
})

it('should fold in the middle and at the end, but not a few rows', () => {
  const now = rows('a b c !x d e f g h i j k !y l m n')
  const was = rows('a b c d e f g h i j k l m n')

  expect(words(foldedSides(was, now, new Set()).after)).toBe('a b c x d e 4 from 5 j k y l m n')
  expect(words(foldedSides(rows('!x'), rows('!y a b c d e f'), new Set()).after)).toBe('y a b 4 from 2')
})
