import { type LineRange, linesOf, type ShownLine } from '@components/code'
import type { DiffSide } from '@ipc/types/diff-side'
import type { StopThere } from './stop'

export interface ShownFile {
  /** The lines that are shown, which are all of the file or those around the ones that count. */
  readonly lines: readonly ShownLine[]
  /** The lines that the step is about, counted in those that are shown. */
  readonly focus?: LineRange
  /** How many lines there are before and behind them. */
  readonly above: number
  readonly below: number
}

/** How many lines are shown on both sides of those that count, so that a reader sees where they stand. */
const AROUND = 3

/** So few more are shown too, because the words that say how many there are take as much place. */
const FEW = 3

/** Where lines of a file stand among some that are shown, as far as these are. In a pull request they are counted on a side. */
export const placeOf = (
  lines: readonly ShownLine[],
  { from, to }: LineRange,
  side: DiffSide = 'after'
): LineRange | undefined => {
  const isOne = (line: ShownLine) => {
    const number = side === 'before' ? line.was : line.number
    return number !== undefined && number >= from && number <= to
  }
  const first = lines.findIndex(isOne)
  return first < 0 ? undefined : { from: first + 1, to: lines.findLastIndex(isOne) + 1 }
}

/** The lines of a pull request that a step is about, with those that were taken out for the first of them. */
const changedPlace = (lines: readonly ShownLine[], now: LineRange, side: DiffSide): LineRange | undefined => {
  const place = placeOf(lines, now, side)
  if (!place || side === 'before' || lines[place.from - 1].change !== 'added') {
    return place
  }
  const { from, to } = place
  const start = lines.findLastIndex(({ change }, at) => at < from - 1 && change !== 'removed')
  return { from: start + 2, to }
}

/** All that can be shown of a file, and where the lines that count stand in it. */
const wholeOf = ({ text, found, change }: StopThere, hasOld: boolean) => {
  const now = found?.now
  if (change && !hasOld) {
    return { lines: change.lines, focus: now && changedPlace(change.lines, now, change.side) }
  }
  const all = linesOf(text, { from: 1, to: Infinity })
  // A file that ends with a line break has no line behind it.
  const lines = all.length > 1 && all.at(-1)!.text === '' ? all.slice(0, -1) : all
  if (!now || !hasOld || !found.isChanged) {
    return { lines, focus: now }
  }
  return {
    lines: [...lines.slice(0, now.from - 1), ...found.lines, ...lines.slice(now.to)],
    focus: { from: now.from, to: now.from + found.lines.length - 1 }
  }
}

/** What is shown of a file: some lines and what is around them, or all of it. With `hasOld`, the lines that were there before stand between the others. */
export const shownFile = (
  stop: StopThere,
  { isWhole, hasOld }: { readonly isWhole: boolean; readonly hasOld: boolean }
): ShownFile => {
  const { lines, focus } = wholeOf(stop, hasOld)
  if (!focus) {
    return { lines, above: 0, below: 0 }
  }
  const { from, to } = focus
  const near = (left: number) => (isWhole || left <= AROUND + FEW ? left : AROUND)
  const before = near(from - 1)
  const behind = near(Math.max(0, lines.length - to))
  return {
    lines: lines.slice(from - 1 - before, to + behind),
    focus: { from: before + 1, to: before + 1 + to - from },
    above: from - 1 - before,
    below: Math.max(0, lines.length - to) - behind
  }
}
