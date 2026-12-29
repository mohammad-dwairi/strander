import type { PartSize, PlacedPart } from '@records/workspace'

/** How the parts of a page stand: in rows of so many columns, with gaps between. */
export interface Rows {
  readonly width: number
  readonly columns: number
  readonly columnGap: number
  readonly rowGap: number
}

export interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** The place that a part has now wins over one that is as near, so that nothing jumps to and fro. */
const LEAD = 20

const spanOf = (size: PartSize, columns: number) => ({ small: 1, medium: Math.min(2, columns), large: columns })[size]

/** Where a part stands, by the heights that the parts have by themselves. A row is as high as the highest in it. */
export const boxOf = (
  id: string,
  parts: readonly PlacedPart[],
  heightOf: (id: string) => number,
  { width, columns, columnGap, rowGap }: Rows
): Box => {
  const column = (width - columnGap * (columns - 1)) / columns
  let top = 0
  let used = 0
  let height = 0
  let box: Box | undefined
  for (const part of parts) {
    const span = spanOf(part.size, columns)
    if (used + span > columns) {
      if (box) {
        break
      }
      top += height + rowGap
      used = 0
      height = 0
    }
    height = Math.max(height, heightOf(part.id))
    if (part.id === id) {
      box = { x: used * (column + columnGap), y: top, width: span * column + (span - 1) * columnGap, height }
    }
    used += span
  }
  return { x: 0, y: 0, width: 0, ...box, height }
}

/** How far a point is from a box, and a little of how far from its middle. */
const farFrom = ({ x, y, width, height }: Box, at: { readonly x: number; readonly y: number }) =>
  Math.hypot(Math.max(x - at.x, 0, at.x - x - width), Math.max(y - at.y, 0, at.y - y - height)) +
  Math.hypot(at.x - x - width / 2, at.y - y - height / 2) / 4

/**
 * The place among the others where a part would stand nearest to the pointer. Each is tried as if the part was there
 * already, so what counts is where the parts would be and not where they are just now.
 */
export const nearestSpot = (
  id: string,
  parts: readonly PlacedPart[],
  heightOf: (id: string) => number,
  rows: Rows,
  at: { readonly x: number; readonly y: number }
) => {
  const now = parts.findIndex((part) => part.id === id)
  const others = parts.toSpliced(now, 1)
  const far = parts.map((_, spot) => {
    const box = boxOf(id, others.toSpliced(spot, 0, parts[now]), heightOf, rows)
    return farFrom(box, at) - (spot === now ? LEAD : 0)
  })
  return far.indexOf(Math.min(...far))
}
