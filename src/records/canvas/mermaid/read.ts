import { DiagramError, graphs, sourceLines, type TextLine } from '@components/diagram-text'
import type { Parts } from '../state'
import { readClasses } from './classes'
import { type Most, onCanvas } from './diagram'
import { readEntities } from './entities'
import { readFlowchart } from './flowchart'
import { readStates } from './states'

const kinds: readonly (readonly [RegExp, (lines: readonly TextLine[], most: Most, header: string) => Parts])[] = [
  [graphs.flowchart, readFlowchart],
  [graphs.classes, readClasses],
  [graphs.entities, readEntities],
  [graphs.states, readStates]
]

/** Reads a diagram that is written as Mermaid, and lays it out. A text that is none throws a `DiagramError`. */
export const readDiagram = (text: string, most = onCanvas): Parts => {
  const [header, ...lines] = sourceLines(text)
  const [, read] = kinds.find(([kind]) => header && kind.test(header.text)) ?? []
  if (!read) {
    throw new DiagramError(
      header?.number ?? 1,
      'a diagram begins with “flowchart”, “classDiagram”, “erDiagram”, “stateDiagram-v2” or “sequenceDiagram”.'
    )
  }
  // What follows the header on its own line belongs to the diagram.
  const [head, ...rest] = header.text.split(';')
  const same = rest.join(';').trim()
  return read(same ? [{ number: header.number, text: same }, ...lines] : lines, most, head.trim())
}
