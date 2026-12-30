import type { PartId, Row, Spot } from '@records/workspace'

export interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export interface Point {
  readonly x: number
  readonly y: number
}

/** How near to the top or the bottom of a row the pointer means a new row there, and at most this part of the row. */
const EDGE = 40

const EDGE_PART = 0.25

const THICK = 3

/** The box around all of the parts of a row. */
const around = (boxes: readonly Box[]): Box => {
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  return {
    ...{ left, top },
    width: Math.max(...boxes.map((box) => box.left + box.width)) - left,
    height: Math.max(...boxes.map((box) => box.top + box.height)) - top
  }
}

/** The middle of the gap before a place in a line of boxes, or where it would be at the ends. */
const gapAt = (ends: readonly (readonly [number, number])[], at: number, gap: number) => {
  const after = ends[at]
  return (after ? after[0] - gap / 2 : ends[at - 1][1] + gap / 2) - THICK / 2
}

/** The line above or below which a part would go. */
const lineAcross = (boxes: readonly Box[], at: number, gap: number, { left, width }: Box): Box => ({
  top: gapAt(
    boxes.map((box) => [box.top, box.top + box.height]),
    at,
    gap
  ),
  ...{ left, width, height: THICK }
})

/**
 * Where a part goes that is let go at a point. In the middle of a row it joins that one, between the parts there. Near the top
 * or the bottom of a row, and on one that is full, it gets a row of its own. The page stands still meanwhile, so what the
 * pointer is over is what the person sees.
 */
export const targetAt = (
  id: PartId,
  rows: readonly Row[],
  boxOf: (id: PartId) => Box,
  gaps: { readonly row: number; readonly column: number },
  { x, y }: Point,
  most: number
): { readonly spot: Spot; readonly line?: Box } => {
  if (rows.length === 0) {
    return { spot: { row: 0 } }
  }
  const boxes = rows.map((row) => around(row.map(boxOf)))
  const far = boxes.map(({ top, height }) => Math.max(top - y, y - top - height, 0))
  const row = far.indexOf(Math.min(...far))
  const { top, height } = boxes[row]
  const edge = Math.min(EDGE, height * EDGE_PART)
  const isFull = rows[row].filter((other) => other !== id).length >= most
  if (isFull || y < top + edge || y > top + height - edge) {
    const to = y < top + height / 2 ? row : row + 1
    return { spot: { row: to }, line: lineAcross(boxes, to, gaps.row, around(boxes)) }
  }
  const parts = rows[row].map(boxOf)
  // In a narrow page the parts of a row are below each other.
  if (parts.length > 1 && parts[0].left === parts[1].left) {
    const at = parts.filter((part) => part.top + part.height / 2 < y).length
    return { spot: { row, at }, line: lineAcross(parts, at, gaps.row, boxes[row]) }
  }
  const at = parts.filter((part) => part.left + part.width / 2 < x).length
  const left = gapAt(
    parts.map((part) => [part.left, part.left + part.width]),
    at,
    gaps.column
  )
  return { spot: { row, at }, line: { ...{ left, top, height }, width: THICK } }
}
