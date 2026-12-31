import { type LineRange, linesOf, type ShownLine } from '@components/code'
import type { FoundStop } from './use-stops'

export interface ShownFile {
  readonly lines: readonly ShownLine[]
  /** The lines to look at, counted in those that are shown. */
  readonly focus?: LineRange
}

/** A whole file as a step shows it: where its lines changed, those that were there before stand between the others. */
export const shownFile = ({ text, found }: Extract<FoundStop, { state: 'there' }>): ShownFile => {
  const all = linesOf(text, { from: 1, to: Infinity })
  if (!found?.now) {
    return { lines: all }
  }
  const { now, isChanged, lines } = found
  if (!isChanged) {
    return { lines: all, focus: now }
  }
  return {
    lines: [...all.slice(0, now.from - 1), ...lines, ...all.slice(now.to)],
    focus: { from: now.from, to: now.from + lines.length - 1 }
  }
}

/** Where a line of the file stands in what is shown of it, from 1. */
export const placeOfLine = ({ lines }: ShownFile, line: number) => lines.findIndex(({ number }) => number === line) + 1
