import type { Canvas } from '@ipc/types/canvas'
import type { CanvasChanges } from '@ipc/types/canvas-changes'
import { tidied } from '../layout'
import { change, remove } from '../state'
import { added, drawn, lineWords } from './added'
import { ChangeError } from './change-error'
import { changedNode } from './changed-node'
import { placedAs } from './placed-as'

/**
 * Makes all of these changes to a canvas, for somebody who does not see it: they say what is on it and what belongs
 * together, and this gives everything its size and its place. What is there and is not named stays as it is.
 */
export const changed = (canvas: Canvas, changes: CanvasChanges, newId: () => string): Canvas => {
  const parts = new Set(canvas.nodes.map(({ id }) => id))
  const lines = new Set(canvas.edges.map(({ id }) => id))
  for (const id of changes.remove) {
    if (!parts.has(id) && !lines.has(id)) {
      throw new ChangeError(`Nothing on this canvas has the id “${id}”.`)
    }
  }
  let next = remove(canvas, new Set(changes.remove))
  for (const to of changes.change_parts) {
    if (!next.nodes.some(({ id }) => id === to.id)) {
      throw new ChangeError(`No part of this canvas has the id “${to.id}”.`)
    }
    next = placedAs(
      change(next, to.id, (node) => changedNode(node, to)),
      to
    )
  }
  for (const to of changes.change_lines) {
    if (!next.edges.some(({ id }) => id === to.id)) {
      throw new ChangeError(`No line of this canvas has the id “${to.id}”.`)
    }
    next = {
      ...next,
      edges: next.edges.map((edge) => (edge.id === to.id ? { ...edge, ...lineWords(to) } : edge))
    }
  }
  next = added(next, changes.add_parts, changes.add_lines, newId)
  if (changes.diagram != null) {
    next = drawn(next, changes.diagram, newId)
  }
  if (changes.background) {
    next = { ...next, background: changes.background }
  }
  return changes.tidy ? tidied(next, new Set()) : next
}
