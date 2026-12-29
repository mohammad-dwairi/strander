import { describe, expect, it } from 'vitest'

import { MOST, strandsOf } from '../strands'

/** The points that a strand is drawn through, without the bend to its thing. */
const wayOf = (d: string) =>
  d
    .slice(1)
    .replace(/C.*/, '')
    .split('L')
    .map((point) => point.split(' ').map(Number))

/** How far to the side a strand is at a height, or nothing where it is not drawn. */
const sideAt = (d: string, y: number) => {
  const way = wayOf(d)
  const next = way.findIndex(([, down]) => down >= y)
  if (next < 1) {
    return undefined
  }
  const [[x, from], [toX, to]] = [way[next - 1], way[next]]
  return x + ((toX - x) * (y - from)) / (to - from)
}

const many = (count: number, apart = 90) => Array.from({ length: count }, (_, at) => 120 + at * apart)

describe('strandsOf', () => {
  it('should draw nothing for a document that shows nothing', () => {
    expect(strandsOf([])).toEqual([])
  })

  it.each([1, 2, MOST, MOST + 1, 40])('should lead each of %i strands to its thing without a jump', (count) => {
    const ends = many(count)
    strandsOf(ends).forEach((d, strand) => {
      expect(d.endsWith(` 76 ${ends[strand]}`)).toBe(true)
      const way = wayOf(d)
      expect(way.at(-1)![1]).toBe(ends[strand] - 26)
      way.forEach(([x, y], at) => {
        // Beside the text, and never over it.
        expect(x).toBeGreaterThanOrEqual(20)
        expect(x).toBeLessThanOrEqual(42)
        if (at > 0) {
          expect(y - way[at - 1][1]).toBeLessThan(6.01)
          expect(Math.abs(x - way[at - 1][0])).toBeLessThan(2)
        }
      })
    })
  })

  it.each([90, 40, 400])('should never let a strand cross another, with things %i apart', (apart) => {
    const ends = many(12, apart)
    const strands = strandsOf(ends)
    for (let y = 60; y < ends.at(-1)!; y += 5) {
      const sides = strands.flatMap((d) => sideAt(d, y) ?? [])
      sides.slice(1).forEach((side, at) => expect(side).toBeLessThanOrEqual(sides[at] + 0.05))
    }
  })

  it('should let a strand part from the last one when there are more than are told apart', () => {
    const strands = strandsOf(many(MOST + 3))
    for (const strand of [MOST, MOST + 1, MOST + 2]) {
      const [[x, y]] = wayOf(strands[strand])
      expect(Math.abs(x - sideAt(strands[strand - 1], y)!)).toBeLessThan(0.05)
    }
  })

  it('should take things that stand at the top or close to each other', () => {
    for (const d of strandsOf([10, 12, 12, 60])) {
      expect(d).not.toMatch(/NaN|undefined/)
    }
  })
})
