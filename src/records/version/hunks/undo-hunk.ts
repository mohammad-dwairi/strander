import { cut, type Hunk, hunksOf, type Lines, linesOf } from './hunks'

/** What becomes of a text when one change of it is undone. */
export type Undone =
  | { readonly is: 'done'; readonly text: string }
  /** It says what it said before the change already. */
  | { readonly is: 'undone' }
  /** Somebody wrote in the same lines since, so the person chooses. `text` is the one with what stood there before. */
  | { readonly is: 'edited'; readonly now: string; readonly before: string; readonly text: string }

/** Whether two places of one text touch, where lines that are gone are a place between two others. */
const touches = (one: Lines, other: Lines) =>
  one.from === one.to ? other.from <= one.from && other.to >= one.to : other.from < one.to && other.to > one.from

const lengthOf = ({ from, to }: Lines) => to - from

/** Undoes one change that led from `was` to `is` in what the text says now, and leaves all else that was written since. */
export const undoHunk = (was: string, is: string, hunk: Hunk, now: string): Undone => {
  const [wasLines, isLines, nowLines] = [linesOf(was), linesOf(is), linesOf(now)]
  const since = hunksOf(isLines, nowLines)
  const touching = since.filter((later) => touches(hunk.is, later.was))
  const from = Math.min(hunk.is.from, ...touching.map(({ was }) => was.from))
  const to = Math.max(hunk.is.to, ...touching.map(({ was }) => was.to))
  const grownBy = (hunks: readonly Hunk[]) => hunks.reduce((sum, { was, is }) => sum + lengthOf(is) - lengthOf(was), 0)
  const shift = grownBy(since.filter((later) => !touching.includes(later) && later.was.to <= from))
  const place: Lines = { from: from + shift, to: to + shift + grownBy(touching) }
  const before = [
    ...isLines.slice(from, hunk.is.from),
    ...wasLines.slice(hunk.was.from, hunk.was.to),
    ...isLines.slice(hunk.is.to, to)
  ]
  const text = nowLines.toSpliced(place.from, lengthOf(place), ...before).join('\n')
  if (touching.length === 0) {
    return { is: 'done', text }
  }
  const says = cut(nowLines, place)
  return says === before.join('\n') && lengthOf(place) === before.length
    ? { is: 'undone' }
    : { is: 'edited', now: says, before: before.join('\n'), text }
}
