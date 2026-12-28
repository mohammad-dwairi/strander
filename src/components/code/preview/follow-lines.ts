import { Chunk } from '@codemirror/merge'
import { Text } from '@codemirror/state'

import { exactly } from '../changes'
import { COMPARING } from '../editor'

/** The first and the last of some lines, from 1. */
export interface LineRange {
  readonly from: number
  readonly to: number
}

/** A line as it is shown: its number by now, and nothing for one that is gone, with what was done to it. */
export interface ShownLine {
  readonly text: string
  readonly number?: number
  readonly change?: 'added' | 'removed'
}

const read = (text: string) => Text.of(text.split(/\r\n|\r|\n/))

/** Some lines of a text as they are. There is nothing where the text ends before them. */
export const linesOf = (text: string, { from, to }: LineRange): ShownLine[] =>
  text
    .split(/\r\n|\r|\n/)
    .slice(from - 1, to)
    .map((text, at) => ({ text, number: from + at }))

export interface Followed {
  /** Where they are by now, or nothing when none is left. */
  readonly now?: LineRange
  readonly isChanged: boolean
  /** The lines of both states, one after the other, with what was done to each. */
  readonly lines: readonly ShownLine[]
}

/** Finds lines of an earlier text in what it is by now, wherever they went, and says whether they are still the same. */
export const followLines = (before: string, now: string, { from, to }: LineRange): Followed | undefined => {
  const [a, b] = [read(before), read(now)]
  if (from > a.lines) {
    return undefined
  }
  const start = a.line(from).from
  const end = a.line(Math.min(to, a.lines)).to + 1
  const changes = exactly(Chunk.build(a, b, COMPARING), a, b)
  let [moved, first, behind] = [0, -1, -1]
  for (const { fromA, toA, fromB, toB } of changes) {
    // What was put right before the first line, or behind the last one, is not one of them.
    if (first < 0 && start < toA) {
      first = start < fromA ? start + moved : fromB
    }
    if (behind < 0 && end <= fromA) {
      behind = end + moved
    }
    if (behind < 0 && end <= toA) {
      behind = toB
    }
    moved = toB - toA
  }
  if (first < 0) {
    first = start + moved
  }
  if (behind < 0) {
    behind = end + moved
  }

  const old = a.sliceString(start, end - 1)
  const isGone = behind <= first
  const text = isGone ? '' : b.sliceString(first, behind - 1)
  const top = isGone ? 0 : b.lineAt(first).number
  const range = isGone ? undefined : { from: top, to: b.lineAt(behind - 1).number }
  if (range && text === old) {
    return { now: range, isChanged: false, lines: linesOf(now, range) }
  }
  return {
    now: range,
    isChanged: true,
    lines: isGone ? old.split('\n').map((text) => ({ text, change: 'removed' })) : both(old, text, top)
  }
}

/** What was there before and what is there now, line by line. */
const both = (before: string, now: string, top: number): ShownLine[] => {
  const [a, b] = [read(before), read(now)]
  const lines: ShownLine[] = []
  let next = 1
  const same = (until: number) => {
    for (; next <= until; next += 1) {
      lines.push({ text: b.line(next).text, number: top + next - 1 })
    }
  }
  for (const { fromA, toA, fromB, toB } of exactly(Chunk.build(a, b, COMPARING), a, b)) {
    const firstNew = fromB > b.length ? b.lines + 1 : b.lineAt(fromB).number
    same(firstNew - 1)
    for (let at = fromA; at < toA; at = a.lineAt(at).to + 1) {
      lines.push({ text: a.lineAt(at).text, change: 'removed' })
    }
    for (let at = fromB; at < toB; at = b.lineAt(at).to + 1, next += 1) {
      lines.push({
        text: b.lineAt(at).text,
        number: top + next - 1,
        change: 'added'
      })
    }
  }
  same(b.lines)
  return lines
}
