/** Two lines are the same one that was changed when at least so much of their words and signs is in both. */
const ALIKE = 0.5

/** Empty lines are all alike, so they say little about what belongs together. */
const EMPTY = 0.1

const wordsOf = (line: string) => line.match(/[\p{L}\p{M}\p{N}_]+|[^\p{L}\p{M}\p{N}_\s]/gu) ?? []

/** How much two lines have in common, from 0 to 1. */
const likeness = (one: readonly string[], other: readonly string[]) => {
  if (one.length + other.length === 0) {
    return EMPTY
  }
  const left = new Map<string, number>()
  for (const word of other) {
    left.set(word, (left.get(word) ?? 0) + 1)
  }
  const common = one.filter((word) => {
    const count = left.get(word) ?? 0
    left.set(word, count - 1)
    return count > 0
  }).length
  return (2 * common) / (one.length + other.length)
}

/** Which lines of one text became which of the other, by their places. Those that are in no pair are gone or new. */
const pairLines = (before: readonly string[], now: readonly string[]): readonly (readonly [number, number])[] => {
  const [a, b] = [before.map(wordsOf), now.map(wordsOf)]
  const alike = a.map((one) => b.map((other) => likeness(one, other)))
  // The most that the lines from each two places on can have in common.
  const most = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  const paired = (i: number, j: number) => {
    const share = alike[i][j]
    return share >= ALIKE || a[i].length + b[j].length === 0 ? share + most[i + 1][j + 1] : 0
  }
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      most[i][j] = Math.max(most[i + 1][j], most[i][j + 1], paired(i, j))
    }
  }
  const pairs: [number, number][] = []
  let [i, j] = [0, 0]
  while (i < a.length && j < b.length && most[i][j] > 0) {
    if (paired(i, j) === most[i][j]) {
      pairs.push([i++, j++])
    } else if (most[i + 1][j] === most[i][j]) {
      i++
    } else {
      j++
    }
  }
  return pairs
}

/** What was done to a line. One that was `replaced` has nothing in common with those that stand in its place now. */
export type LineFate = 'paired' | 'alone' | 'replaced'

/** What was done to each line of both texts: one with nothing in its place on the other side stands alone. */
export const fatesOf = (before: readonly string[], now: readonly string[]) => {
  const pairs = pairLines(before, now)
  const a: LineFate[] = before.map(() => 'paired')
  const b: LineFate[] = now.map(() => 'paired')
  let [i, j] = [0, 0]
  for (const [nextA, nextB] of [...pairs, [before.length, now.length] as const]) {
    const fate = nextA > i && nextB > j ? 'replaced' : 'alone'
    a.fill(fate, i, nextA)
    b.fill(fate, j, nextB)
    ;[i, j] = [nextA + 1, nextB + 1]
  }
  return { a, b }
}
