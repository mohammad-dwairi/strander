import type { Node, NodeType, ResolvedPos } from 'prosemirror-model'
import type { EditorState, Transaction } from 'prosemirror-state'

import { isHolder, isList, nodes } from './schema'

/**
 * A block that can be moved as one: each block at the top of the text, and in the place of a list each of its items,
 * however deep. The steps of a walkthrough are units like items, and what stands in one goes with it.
 */
export interface Unit {
  /** Where it starts. */
  readonly at: number
  readonly node: Node
}

const isItem = ({ type }: Node) => type === nodes.list_item || type === nodes.step

/** Whether a unit has its place in a list or a walkthrough, and stands in no other block. */
const holds = (node: Node | null | undefined, { type }: Node) =>
  type === nodes.step ? node?.type === nodes.walkthrough : isList(node)

/** The unit that a place in the text is in: the item around it that is nearest, or else the block at the top. */
export const unitAt = ($at: ResolvedPos): Unit | undefined => {
  for (let depth = $at.depth; depth > 0; depth -= 1) {
    const node = $at.node(depth)
    if (isItem(node) || (depth === 1 && !isHolder(node))) {
      return { at: $at.before(depth), node }
    }
  }
  // Between two blocks: the one that starts there.
  const { nodeAfter } = $at
  if (!nodeAfter) {
    return undefined
  }
  if (!isHolder(nodeAfter)) {
    return { at: $at.pos, node: nodeAfter }
  }
  return { at: $at.pos + 1, node: nodeAfter.firstChild! }
}

/** The unit that the selection is in, or the one that is selected whole. */
export const unitOf = ({ selection }: EditorState): Unit | undefined => {
  const { node } = selection as { node?: Node }
  if (node && (isItem(node) || selection.$from.depth === 0)) {
    return { at: selection.from, node }
  }
  return unitAt(selection.$from)
}

/** Every unit, in the order that it is read. */
export const unitsOf = (doc: Node): readonly Unit[] => {
  const units: Unit[] = []
  doc.descendants((node, at, parent) => {
    if (isItem(node) || (parent === doc && !isHolder(node))) {
      units.push({ at, node })
    }
    return isHolder(node) || isItem(node)
  })
  return units
}

/** Makes one list of two of a kind that meet at a place. */
const joinLists = (tr: Transaction, at: number) => {
  const { nodeBefore, nodeAfter } = tr.doc.resolve(at)
  if (isHolder(nodeBefore) && nodeBefore!.type === nodeAfter?.type) {
    tr.join(at)
  }
}

/** Takes a unit away, with the list that has nothing left in it, and gives the place where it was. */
export const cut = (tr: Transaction, { at, node }: Unit): number => {
  let $at = tr.doc.resolve(at)
  let end = at + node.nodeSize
  // An item can be the only one of a list that is all there is in a quote.
  while ($at.depth > 0 && $at.parent.childCount === 1) {
    end = $at.after()
    $at = tr.doc.resolve($at.before())
  }
  if ($at.parent.childCount === 1) {
    // A text has one block at least.
    tr.replaceWith($at.pos, end, nodes.paragraph.create())
    return $at.pos
  }
  tr.delete($at.pos, end)
  return $at.pos
}

/**
 * Moves a unit to another place between blocks or between items. An item that leaves its list takes a list of that kind
 * with it, unless it lands in one or beside one of its own kind.
 */
export const move = (tr: Transaction, unit: Unit, to: number): Transaction => {
  const { at, node } = unit
  if (to >= at && to <= at + node.nodeSize) {
    return tr
  }
  const list = isItem(node) ? tr.doc.resolve(at).parent : undefined
  const start = tr.mapping.maps.length
  const from = cut(tr, unit)
  const wasCut = tr.mapping.maps.length
  const target = tr.mapping.slice(start).map(to, -1)
  if (list && !holds(tr.doc.resolve(target).parent, node)) {
    const own = list.type.create({ ...list.attrs, start: 1 }, node)
    tr.insert(target, own)
    joinLists(tr, target + own.nodeSize)
    joinLists(tr, target)
  } else {
    tr.insert(target, node)
  }
  // What stood on both sides of it stands together now.
  joinLists(tr, tr.mapping.slice(wasCut).map(from, -1))
  return tr
}

/** The place where a unit goes when it is moved one step up or down, or nothing at the end of the way. */
export const stepOf = (doc: Node, unit: Unit, by: -1 | 1): number | undefined => {
  const $at = doc.resolve(unit.at)
  const place = $at.index()
  const neighbour = $at.parent.maybeChild(place + by)
  if (neighbour) {
    return by < 0 ? unit.at - neighbour.nodeSize : unit.at + unit.node.nodeSize + neighbour.nodeSize
  }
  // Out of a list, but only out of one that stands by itself.
  if ($at.depth !== 1) {
    return undefined
  }
  const before = doc.resolve($at.before())
  const next = doc.maybeChild(before.index() + by)
  if (!next) {
    return undefined
  }
  const edge = by < 0 ? before.pos : $at.after()
  // Into the list that comes next, at its near end.
  if (next.type === $at.parent.type) {
    return by < 0 ? edge - 1 : edge + 1
  }
  return edge + by * next.nodeSize
}

/** A line between two units, where one can be dropped. */
export interface Gap {
  readonly at: number
  /** Where the block starts that it is drawn beside, and at which of its edges. */
  readonly beside: number
  readonly edge: 'top' | 'bottom'
}

/** Every place where a unit can be dropped. An item goes among items, or between two blocks that are no lists. */
export const gapsFor = (doc: Node, dragged: Unit): readonly Gap[] => {
  const gaps: Gap[] = []
  const isDragged = isItem(dragged.node)
  doc.forEach((node, at, place) => {
    const isLast = place === doc.childCount - 1
    const isHeld = (other: Node | null) => isDragged && holds(other, dragged.node)
    if (!isHeld(node) && !isHeld(doc.maybeChild(place - 1))) {
      gaps.push({ at, beside: at, edge: 'top' })
    }
    if (isDragged) {
      node.descendants((item, offset, parent) => {
        const itemAt = at + 1 + offset
        // Not into itself.
        if (itemAt === dragged.at) {
          return false
        }
        if (item.type !== dragged.node.type) {
          return true
        }
        gaps.push({ at: itemAt, beside: itemAt, edge: 'top' })
        if (item === parent?.lastChild) {
          gaps.push({
            at: itemAt + item.nodeSize,
            beside: itemAt,
            edge: 'bottom'
          })
        }
        return true
      })
    }
    if (isLast && !isHeld(node)) {
      gaps.push({ at: at + node.nodeSize, beside: at, edge: 'bottom' })
    }
  })
  return gaps
}

export const isTextLine = (type: NodeType) => type === nodes.paragraph || type === nodes.heading

/** Whether a block is a paragraph that nobody has written in. */
export const isEmptyLine = (node?: Node | null) => node?.type === nodes.paragraph && node.content.size === 0

/** Whether a text is nothing but such a line. */
export const isEmptyText = (doc: Node) => doc.childCount === 1 && isEmptyLine(doc.firstChild)

/** Where a new block goes: in the place of an empty line, or after the block at the top that the cursor is in. */
export const placeForNew = ({ selection: { $from } }: EditorState) => {
  if ($from.depth === 0) {
    return undefined
  }
  const { type, content } = $from.node(1)
  const end = $from.after(1)
  return { start: isTextLine(type) && content.size === 0 ? $from.before(1) : end, end }
}
