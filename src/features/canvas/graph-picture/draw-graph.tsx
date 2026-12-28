import { readDiagram } from '@records/canvas'
import { GraphPicture } from './graph-picture'
import { inText } from './words-of-shape'

/** Reads a diagram that is written in a text as Mermaid, and draws it. */
export const drawGraph = (text: string) => <GraphPicture parts={readDiagram(text, inText)} />
