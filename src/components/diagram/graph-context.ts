import { createContext, type ReactNode } from 'react'

import { isGraph, isSequence } from '@components/diagram-text'

/** Draws a diagram of shapes and lines that is written as Mermaid. A text that it cannot read throws a `DiagramError`. */
export type DrawGraph = (text: string) => ReactNode

/** What draws the shapes and lines, which are those of a canvas. Without it a text shows them as it was written. */
export const GraphContext = createContext<DrawGraph | undefined>(undefined)

/** Whether a block of code is a diagram that is drawn in the place of its code. */
export const isDiagram = (language: unknown, text: string) =>
  language === 'mermaid' && (isSequence(text) || isGraph(text))
