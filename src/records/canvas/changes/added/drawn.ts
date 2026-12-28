import { isSequence } from '@components/diagram-text'
import type { Canvas } from '@ipc/types/canvas'
import { readDiagram, sequenceCard } from '../../mermaid'
import { put } from './put'

/** Puts a diagram that was written as a text onto the canvas. */
export const drawn = (canvas: Canvas, text: string, newId: () => string): Canvas => {
  if (!isSequence(text)) {
    return put(canvas, readDiagram(text))
  }
  const card = { ...sequenceCard(text), id: newId(), x: 0, y: 0, colour: null }
  return put(canvas, { nodes: [{ type: 'text', ...card }], edges: [] })
}
