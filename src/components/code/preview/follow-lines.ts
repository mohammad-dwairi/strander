import { changesBetween, textOf } from '../changes'
import type { LineRange } from '../place'

/** A line as it is shown: its number by now, and nothing for one that is gone, the one that it had, and what was done to it. */
export interface ShownLine {
  readonly text: string
  readonly number?: number
  /** Nothing for a line that is new, and where nobody asked. */
  readonly was?: number
  readonly change?: 'added' | 'removed'
}

/** Some lines of a text as they are. There is nothing where the text ends before them. */
export const linesOf = (text: string, { from, to }: LineRange): ShownLine[] =>
  text
    .split('\n')
    .slice(from - 1, to)
    .map((text, at) => ({ text, number: from + at }))

export interface Followed {
  /** Where they are by now, or nothing when none is left. */
  readonly now?: LineRange
  readonly isChanged: boolean
  /** The lines of both states, one after the other, with what was done to each. */
  readonly lines: readonly ShownLine[]
}

/** Where the part of a text from `start` to `end` begins and ends once the text was changed. */
const movedBy = (changes: ReturnType<typeof changesBetween>, start: number, end: number) => {
  let moved = 0
  let first: number | undefined
  let behind: number | undefined
  for (const { fromA, toA, fromB, toB } of changes) {
    // What was put right before the first line, or behind the last one, is not one of them.
    if (first === undefined && start < toA) {
      first = start < fromA ? start + moved : fromB
    }
    if (behind === undefined && end <= toA) {
      behind = end <= fromA ? end + moved : toB
    }
    moved = toB - toA
  }
  return { first: first ?? start + moved, behind: behind ?? end + moved }
}

/** Finds lines of an earlier text in what it is by now, wherever they went, and says whether they are still the same. */
export const followLines = (before: string, now: string, { from, to }: LineRange): Followed | undefined => {
  const [a, b] = [textOf(before), textOf(now)]
  if (from > a.lines) {
    return undefined
  }
  const start = a.line(from).from
  const end = a.line(Math.min(to, a.lines)).to + 1
  const { first, behind } = movedBy(changesBetween(a, b), start, end)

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

/** Where some lines are by now, as far as that can be said. */
export interface Found extends Followed {
  /** Whether it is known that they are the lines that were meant. */
  readonly isKnown: boolean
}

/** Finds lines by the text that they were counted in, `then`, or by their numbers alone without it. `hasCommit` says that there should be one. */
export const findLines = (
  then: string | null | undefined,
  text: string,
  range: LineRange,
  hasCommit: boolean
): Found => {
  const followed = then == null ? undefined : followLines(then, text, range)
  if (followed) {
    return { ...followed, isKnown: true }
  }
  const lines = linesOf(text, range)
  const now = lines.length > 0 ? { from: range.from, to: range.from + lines.length - 1 } : undefined
  // A commit that is not in this repository says nothing about these lines.
  return { now, isChanged: false, lines, isKnown: !hasCommit }
}

/** Every line of a text before and after it was changed, each with its numbers. The end of the last line is no line. */
export const changedLines = (before: string, now: string): ShownLine[] => {
  const [a, b] = [before, now].map((text) => text.replace(/\n$/, ''))
  const whole = (text: string, change: 'added' | 'removed') =>
    linesOf(text, { from: 1, to: Infinity }).map(({ text, number }) =>
      change === 'added' ? { text, number, change } : { text, was: number, change }
    )
  if (before === '' || now === '') {
    return [...(before ? whole(a, 'removed') : []), ...(now ? whole(b, 'added') : [])]
  }
  let was = 0
  return both(a, b, 1).map((line) => (line.change === 'added' ? line : { ...line, was: (was += 1) }))
}

/** What was there before and what is there now, line by line. */
const both = (before: string, now: string, top: number): ShownLine[] => {
  const [a, b] = [textOf(before), textOf(now)]
  const lines: ShownLine[] = []
  let next = 1
  const same = (until: number) => {
    for (; next <= until; next += 1) {
      lines.push({ text: b.line(next).text, number: top + next - 1 })
    }
  }
  for (const { fromA, toA, fromB, toB } of changesBetween(a, b)) {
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
