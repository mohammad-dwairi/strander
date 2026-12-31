import type { Canvas } from '@ipc/types/canvas'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Side } from '@ipc/types/side'
import { hasRows } from '../shapes'
import { middleOf } from './box'
import type { Shift } from './curve'

/** An end of a line where it meets a class or a table. */
interface MeetingEnd {
  readonly edge: CanvasEdge
  readonly end: keyof Shift
  readonly box: CanvasNode
  readonly side: Side
  /** Where the line comes from, along that side. */
  readonly toward: number
  /** What the end is drawn as. Ends with the same sign meet in one point. */
  readonly sign: string
}

const NO_SHIFT: Shift = { from: 0, to: 0 }

const isLevel = (side: Side) => side === 'top' || side === 'bottom'

const hasEndsApart = (node?: CanvasNode) => node?.type === 'shape' && hasRows(node.shape)

/** One end of a line, or nothing where it is no class and no table that it meets. */
const meetingEnd = (
  edge: CanvasEdge,
  end: keyof Shift,
  boxes: ReadonlyMap<string, CanvasNode>
): MeetingEnd | undefined => {
  const isFrom = end === 'from'
  const box = boxes.get(isFrom ? edge.fromNode : edge.toNode)
  const other = boxes.get(isFrom ? edge.toNode : edge.fromNode)
  if (!box || !hasEndsApart(box) || !other || other === box) {
    return undefined
  }
  const side = isFrom ? edge.fromSide : edge.toSide
  const next = edge.bends.at(isFrom ? 0 : -1) ?? middleOf(other)
  const sign = isFrom ? edge.fromEnd : edge.toEnd
  return {
    edge,
    end,
    box,
    side,
    toward: isLevel(side) ? next.x : next.y,
    sign: sign === 'triangle' ? sign : `${edge.id} ${end}`
  }
}

const mean = (of: readonly number[]) => of.reduce((sum, one) => sum + one, 0) / of.length

/** How far each sign on one side is moved off its middle, in the order in which the lines come, or nothing for one alone. */
const placesOn = (ends: readonly MeetingEnd[]): ReadonlyMap<string, number> | undefined => {
  const places = new Map<string, number[]>()
  for (const { sign, toward } of ends) {
    places.set(sign, [...(places.get(sign) ?? []), toward])
  }
  if (places.size < 2) {
    return undefined
  }
  const order = [...places].toSorted(([, one], [, other]) => mean(one) - mean(other)).map(([sign]) => sign)
  const [{ box, side }] = ends
  const step = Math.min(48, (isLevel(side) ? box.width : box.height) / (order.length + 0.5))
  return new Map(order.map((sign, at) => [sign, (at - (order.length - 1) / 2) * step]))
}

/**
 * How the ends of lines are moved that meet a class or a table on one side, by the id of the line. There each end says
 * something, so none may lie on another, in the order in which they come. Lines of inheritance meet in one point, as UML
 * draws them.
 */
export const shiftsOf = ({ nodes, edges }: Pick<Canvas, 'nodes' | 'edges'>): ReadonlyMap<string, Shift> => {
  const boxes = new Map(nodes.map((node) => [node.id, node]))
  const sides = new Map<string, MeetingEnd[]>()
  for (const edge of edges) {
    for (const end of ['from', 'to'] as const) {
      const meeting = meetingEnd(edge, end, boxes)
      if (meeting) {
        const key = `${meeting.box.id} ${meeting.side}`
        sides.set(key, [...(sides.get(key) ?? []), meeting])
      }
    }
  }
  const shifts = new Map<string, Shift>()
  for (const ends of sides.values()) {
    const places = placesOn(ends)
    if (!places) {
      continue
    }
    for (const { edge, end, sign } of ends) {
      shifts.set(edge.id, { ...(shifts.get(edge.id) ?? NO_SHIFT), [end]: places.get(sign)! })
    }
  }
  return shifts
}
