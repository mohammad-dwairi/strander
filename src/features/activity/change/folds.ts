import type { Row } from '@records/activity'

/** How many rows beside a change stay in sight, so that it is seen where it is. */
const BESIDE = 2

/** The fewest rows that are worth a fold. */
const FEWEST = 4

/** Rows in sight, or as many that stayed the same and are folded. `key` is the same on both sides. */
export type Piece =
  | { readonly is: 'row'; readonly at: number; readonly row: Row }
  | { readonly is: 'fold'; readonly key: number; readonly count: number }

/** The number of each row among those that stayed the same, or nothing for one that changed. */
const numbersOf = (rows: readonly Row[]) => {
  let next = 0
  return rows.map(({ isChanged }) => (isChanged ? undefined : next++))
}

/** The runs of rows that are far from any change, as the number of their first one and how many they are. */
const runsOf = (sides: readonly (readonly Row[])[]) => {
  const near = new Set<number>()
  let total = 0
  for (const rows of sides) {
    const numbers = numbersOf(rows)
    total = numbers.filter((number) => number !== undefined).length
    rows.forEach(({ isChanged }, at) => {
      if (isChanged) {
        for (const number of numbers.slice(Math.max(0, at - BESIDE), at + BESIDE + 1)) {
          if (number !== undefined) {
            near.add(number)
          }
        }
      }
    })
  }
  const runs = new Map<number, number>()
  let first = 0
  for (let number = 0; number <= total; number += 1) {
    if (number === total || near.has(number)) {
      if (number - first >= FEWEST) {
        runs.set(first, number - first)
      }
      first = number + 1
    }
  }
  return runs
}

/** Both sides of a part with their long runs of equal rows folded, but those that the person opened. */
export const foldedSides = (before: readonly Row[], after: readonly Row[], opened: ReadonlySet<number>) => {
  const runs = runsOf([before, after])
  const pieces = (rows: readonly Row[]): Piece[] => {
    const numbers = numbersOf(rows)
    const shown: Piece[] = []
    for (let at = 0; at < rows.length; at += 1) {
      const key = numbers[at]
      const count = key === undefined || opened.has(key) ? undefined : runs.get(key)
      if (count === undefined) {
        shown.push({ is: 'row', at, row: rows[at] })
      } else {
        shown.push({ is: 'fold', key: key!, count })
        at += count - 1
      }
    }
    return shown
  }
  return { before: pieces(before), after: pieces(after) }
}
