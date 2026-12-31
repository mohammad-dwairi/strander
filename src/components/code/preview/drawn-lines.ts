import { Decoration, EditorView, lineNumbers } from '@codemirror/view'

import type { ShownLine } from './follow-lines'

/** The ground of the lines that something was done to. */
export const linesLook = EditorView.theme({
  '.cm-line[data-change=added]': { backgroundColor: 'var(--diff-added)' },
  '.cm-line[data-change=removed]': { backgroundColor: 'var(--diff-removed)' }
})

/** Gives lines out of a file the numbers that they have there, and the ground of what was done to them. */
export const drawnLines = (lines: readonly ShownLine[]) => [
  lineNumbers({
    formatNumber: (at) =>
      // The gutter asks for a number of nines too, to be as wide as the widest.
      String(at > lines.length ? (lines.findLast(({ number }) => number)?.number ?? '') : (lines[at - 1].number ?? ''))
  }),
  EditorView.decorations.of(({ state }) =>
    Decoration.set(
      lines.flatMap(({ change }, at) =>
        change ? [Decoration.line({ attributes: { 'data-change': change } }).range(state.doc.line(at + 1).from)] : []
      )
    )
  )
]
