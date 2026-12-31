import type { Canvas } from '@ipc/types/canvas'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { NewLine } from '@ipc/types/new-line'
import type { NewPart } from '@ipc/types/new-part'
import { nearestSides } from '../../geometry'
import { laidOut } from '../../layout'
import { around, hasRoomFor, lineBetween, placed, usualEnds } from '../../state'
import { ChangeError } from '../change-error'
import { lineWords } from './line-words'
import { type Plan, planOf } from './plan'
import { put, putInto } from './put'

const edgeOf = (line: NewLine, { idOf, nodeAt }: Plan, newId: () => string): CanvasEdge => {
  const [from, to] = [idOf(line.from), idOf(line.to)]
  return {
    ...lineBetween(newId(), [from, 'bottom'], [to, 'top']),
    ...usualEnds(nodeAt(from), nodeAt(to)),
    ...lineWords(line)
  }
}

/** The new parts by the place that they go to: into a group that is there, or beside everything. */
const blocksOf = ({ nodes, frames, goalOf }: Plan) => {
  const blocks = new Map<string | undefined, CanvasNode[]>()
  for (const node of nodes.values()) {
    if (frames.has(node.id)) {
      continue
    }
    const at = goalOf(node.id)
    blocks.set(at, [...(blocks.get(at) ?? []), node])
  }
  return blocks
}

/** Lays out what goes to one place by itself, and puts it there. */
const withBlock = (
  canvas: Canvas,
  own: CanvasNode[],
  group: string | undefined,
  edges: readonly CanvasEdge[],
  { there, parents, besideOf }: Plan
): Canvas => {
  const ids = new Set(own.map(({ id }) => id))
  const between = edges.filter(({ fromNode, toNode }) => ids.has(fromNode) && ids.has(toNode))
  const inner = new Map(
    own.map(({ id }) => {
      const parent = parents.get(id)
      return [id, parent && ids.has(parent) ? parent : undefined]
    })
  )
  const some = laidOut({ nodes: own, edges: between }, inner, 'TB')
  if (group) {
    if (!hasRoomFor(canvas, some)) {
      throw new ChangeError('This canvas has no room for all of it.')
    }
    return putInto(canvas, some, group)
  }
  const joined = edges.flatMap(({ fromNode, toNode }) =>
    ids.has(fromNode) !== ids.has(toNode) ? [ids.has(fromNode) ? toNode : fromNode] : []
  )
  const beside = [...joined, ...own.map(({ id }) => besideOf(id))].find((id) => id && there.has(id))
  return put(canvas, some, beside ? there.get(beside) : undefined)
}

/** Draws the new groups around what they are for. */
const withFrames = (canvas: Canvas, { frames, nodes, parents, depthOf }: Plan): Canvas =>
  // The inner frames first, since an outer one goes around them.
  [...frames]
    .toSorted(([a], [b]) => depthOf(b) - depthOf(a))
    .reduce((next, [id, own]) => {
      const inside = next.nodes.filter((node) => own.includes(node.id) || parents.get(node.id) === id)
      return { ...next, nodes: [placed(nodes.get(id)!, around(inside)), ...next.nodes] }
    }, canvas)

/** Draws the new lines that are not there yet, from the sides that are nearest to each other. */
const withLines = (canvas: Canvas, edges: readonly CanvasEdge[]): Canvas => {
  const known = new Set(canvas.edges.map((edge) => edge.id))
  const boxes = new Map(canvas.nodes.map((node) => [node.id, node]))
  const others = edges.flatMap((edge): CanvasEdge[] => {
    if (known.has(edge.id)) {
      return []
    }
    const [from, to] = [boxes.get(edge.fromNode)!, boxes.get(edge.toNode)!]
    const [fromSide, toSide] = from === to ? (['right', 'right'] as const) : nearestSides(from, to)
    return [{ ...edge, fromSide, toSide }]
  })
  return { ...canvas, edges: [...canvas.edges, ...others] }
}

/** Puts new parts and lines onto a canvas. */
export const added = (
  canvas: Canvas,
  parts: readonly NewPart[],
  lines: readonly NewLine[],
  newId: () => string
): Canvas => {
  const plan = planOf(canvas, parts, newId)
  const edges = lines.map((line) => edgeOf(line, plan, newId))
  const withParts = [...blocksOf(plan)].reduce((next, [group, own]) => withBlock(next, own, group, edges, plan), canvas)
  return withLines(withFrames(withParts, plan), edges)
}
