import { type LineRange, linesOf, type ShownLine } from '@components/code'
import type { FoundStop } from './use-stops'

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

/** What is shown of a file: some lines and what is around them, or all of it. With `hasOld`, the lines that were there before stand between the others. */
export const shownFile = (
  { text, found }: Extract<FoundStop, { state: 'there' }>,
  { isWhole, hasOld }: { readonly isWhole: boolean; readonly hasOld: boolean }
): ShownFile => {
  const all = linesOf(text, { from: 1, to: Infinity })
  // A file that ends with a line break has no line behind it.
  const count = all.length > 1 && all.at(-1)!.text === '' ? all.length - 1 : all.length
  const now = found?.now
  if (!now) {
    return { lines: all.slice(0, count), above: 0, below: 0 }
  }
  const near = (left: number) => (isWhole || left <= AROUND + FEW ? left : AROUND)
  const before = near(now.from - 1)
  const behind = near(Math.max(0, count - now.to))
  const lines =
    hasOld && found.isChanged
      ? found.lines
      : found.lines.flatMap(({ text, number }) => (number ? { text, number } : []))
  return {
    lines: [...all.slice(now.from - 1 - before, now.from - 1), ...lines, ...all.slice(now.to, now.to + behind)],
    focus: { from: before + 1, to: before + lines.length },
    above: now.from - 1 - before,
    below: Math.max(0, count - now.to) - behind
  }
}

/** Where lines of the file stand among those that are shown, as far as these are. */
export const placeOf = ({ lines }: ShownFile, { from, to }: LineRange): LineRange | undefined => {
  const first = lines.findIndex(({ number }) => number !== undefined && number >= from && number <= to)
  const last = lines.findLastIndex(({ number }) => number !== undefined && number >= from && number <= to)
  return first < 0 ? undefined : { from: first + 1, to: last + 1 }
}
