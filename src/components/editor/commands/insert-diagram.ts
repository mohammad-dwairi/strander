import { type Command, TextSelection } from 'prosemirror-state'

import { nodes, placeForNew, schema } from '../schema'

/** What a new diagram starts with, which says how one is written. */
const SAMPLE_DIAGRAM = `flowchart LR
  A[First step] --> B{Is it right?}
  B -->|Yes| C[Next step]
  B -->|No| A`

/** Puts a diagram where the cursor is, with its first words selected to be written over. */
export const insertDiagram: Command = (state, dispatch) => {
  const place = placeForNew(state)
  if (!place) {
    return false
  }
  const { start, end } = place
  const isLast = end === state.doc.content.size
  const diagram = nodes.code_block.create({ language: 'mermaid' }, schema.text(SAMPLE_DIAGRAM))
  const { tr } = state
  tr.replaceWith(start, end, [diagram, ...(isLast ? [nodes.paragraph.create()] : [])])
  const words = 'First step'
  const from = start + 1 + SAMPLE_DIAGRAM.indexOf(words)
  tr.setSelection(TextSelection.create(tr.doc, from, from + words.length))
  dispatch?.(tr.scrollIntoView())
  return true
}
