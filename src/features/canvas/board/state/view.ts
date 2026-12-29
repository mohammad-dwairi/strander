import { type Box, middleOf, type Point } from '@records/canvas'

/** Which part of the board is on screen: a point of the board is drawn at its place times `scale`, plus `x` and `y`. */
export interface View extends Point {
  readonly scale: number
}

const SMALLEST = 0.1

const LARGEST = 2

/** The room that is left around what is shown whole, in pixels of the screen. */
const MARGIN = 64

const limited = (scale: number) => Math.min(LARGEST, Math.max(SMALLEST, scale))

/** The same view at another zoom, where the point `at` of the screen stays. */
export const zoomed = (view: View, scale: number, at: Point): View => {
  const to = limited(scale)
  const by = to / view.scale
  return {
    scale: to,
    x: at.x - (at.x - view.x) * by,
    y: at.y - (at.y - view.y) * by
  }
}

/** A box in the middle of the screen, whole, and never larger than it is. */
export const viewOf = (box: Box, width: number, height: number): View => {
  const scale = limited(
    Math.min(1, (width - 2 * MARGIN) / Math.max(1, box.width), (height - 2 * MARGIN) / Math.max(1, box.height))
  )
  const { x, y } = middleOf(box)
  return { scale, x: width / 2 - x * scale, y: height / 2 - y * scale }
}

/** The part of the board that is on screen. */
export const inSight = (
  { x, y, scale }: View,
  { width, height }: { readonly width: number; readonly height: number }
): Box => ({
  x: -x / scale,
  y: -y / scale,
  width: width / scale,
  height: height / scale
})
