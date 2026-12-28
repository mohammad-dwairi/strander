import { type FC, useDeferredValue } from 'react'

import { isSequence } from '@components/diagram-text'
import { Graph } from './graph'
import { Sequence } from './sequence'

interface DiagramProps {
  readonly text: string
}

/** A diagram in a text, which is written there as Mermaid. */
export const Diagram: FC<DiagramProps> = ({ text }) => {
  // Typing goes before drawing, and so does the text around it: each one is drawn by itself, so many never hold the window.
  const drawn = useDeferredValue(text, '')
  if (!drawn) {
    return null
  }
  return isSequence(drawn) ? <Sequence text={drawn} /> : <Graph text={drawn} />
}
