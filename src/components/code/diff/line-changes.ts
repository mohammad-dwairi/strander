import type { Chunk } from '@codemirror/merge'
import type { Text } from '@codemirror/state'

import { fatesOf, type LineFate } from '../changes'
import { changeOf } from '../editor'

/** So many pairs of lines, and so many signs, are compared in one place, so that no text holds the window. */
const MOST_PAIRS = 2_500

const MOST_SIGNS = 100_000

type Fates = Readonly<Record<'a' | 'b', readonly LineFate[]>>

/** A chunk stays the same one as long as its lines do. */
const known = new WeakMap<Chunk, Fates>()

/** An empty text has no line, though an editor shows one. */
const linesIn = (doc: Text, from: number, to: number) =>
  from < to && doc.length > 0 ? doc.sliceString(from, Math.min(to - 1, doc.length)).split('\n') : []

const fatesIn = (chunk: Chunk, a: Text, b: Text) => {
  const before = known.get(chunk)
  if (before) {
    return before
  }
  const [gone, added] = [linesIn(a, chunk.fromA, chunk.toA), linesIn(b, chunk.fromB, chunk.toB)]
  const signs = chunk.toA - chunk.fromA + chunk.toB - chunk.fromB
  const isLong = gone.length * added.length > MOST_PAIRS || signs > MOST_SIGNS
  const fates = isLong ? { a: [], b: [] } : fatesOf(gone, added)
  known.set(chunk, fates)
  return fates
}

/**
 * What was done to the line at a place of a chunk, from 0. One without anything in its place on the other side is new or gone,
 * also next to changed ones. No words stand out in one of which nothing is on the other side.
 */
export const changeOfLine = (chunk: Chunk, side: 'a' | 'b', at: number, docs: Record<'a' | 'b', Text>) => {
  const fate = fatesIn(chunk, docs.a, docs.b)[side][at]
  return {
    change: fate === 'alone' ? (side === 'a' ? 'removed' : 'added') : changeOf(chunk),
    isWhole: fate === 'replaced'
  } as const
}
