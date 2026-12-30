import { getChunks } from '@codemirror/merge'
import { type EditorState, type Range, RangeSet, StateField } from '@codemirror/state'
import { Decoration, EditorView, gutterLineClass, GutterMarker, gutterWidgetClass } from '@codemirror/view'

import { changeOf } from '../editor'

class Ground extends GutterMarker {
  constructor(override readonly elementClass: string) {
    super()
  }
}

const grounds = {
  added: new Ground('cm-ground-added'),
  modified: new Ground('cm-ground-modified'),
  removed: new Ground('cm-ground-removed')
}

const blank = new Ground('cm-ground-blank')

const groundsOf = (state: EditorState) => {
  const { chunks, side } = getChunks(state) ?? { chunks: [] }
  const found: Range<Ground>[] = []
  for (const chunk of chunks) {
    const [from, to] = side === 'a' ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB]
    for (let at = from; at < Math.min(to, state.doc.length + 1); at = state.doc.lineAt(at).to + 1) {
      found.push(grounds[changeOf(chunk)].range(at))
    }
  }
  return RangeSet.of(found)
}

/** Says of each line in sight that is not on both sides what was done to it. */
const changes = EditorView.decorations.of(({ state, viewport }) => {
  const found: Range<Decoration>[] = []
  const { chunks, side } = getChunks(state) ?? { chunks: [] }
  for (const chunk of chunks) {
    const [from, to] = side === 'a' ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB]
    const line = Decoration.line({
      attributes: { 'data-change': changeOf(chunk) }
    })
    const end = Math.min(to, viewport.to + 1, state.doc.length + 1)
    let at = Math.max(from, viewport.from)
    while (at < end) {
      found.push(line.range(at))
      at = state.doc.lineAt(at).to + 1
    }
  }
  return Decoration.set(found)
})

const look = EditorView.theme({
  '.cm-scroller': { cursor: 'text' },
  '&.cm-merge-a .cm-changedLine, &.cm-merge-b .cm-changedLine': {
    backgroundColor: 'var(--diff-modified)'
  },
  '&.cm-merge-b .cm-changedLine[data-change=added]': {
    backgroundColor: 'var(--diff-added)'
  },
  '&.cm-merge-a .cm-changedLine[data-change=removed]': {
    backgroundColor: 'var(--diff-removed)'
  },
  // The words that differ in a line that is on both sides.
  '&.cm-merge-a .cm-changedText, &.cm-merge-b .cm-changedText': {
    background: 'none'
  },
  '&.cm-merge-a [data-change=modified] .cm-changedText, &.cm-merge-b [data-change=modified] .cm-changedText': {
    borderRadius: '2px',
    background: 'var(--diff-words)',
    boxShadow: 'inset 0 0 0 1px var(--diff-words-edge)'
  },
  // A number is too faint for a ground with a colour.
  '.cm-ground-added, .cm-ground-modified, .cm-ground-removed': { color: 'var(--code-text)' },
  '.cm-ground-modified': { backgroundColor: 'var(--diff-modified)' },
  '.cm-ground-added': { backgroundColor: 'var(--diff-added)' },
  '.cm-ground-removed': { backgroundColor: 'var(--diff-removed)' },
  // Where one side has no line.
  '.cm-mergeSpacer, .cm-ground-blank': {
    background: 'repeating-linear-gradient(135deg, var(--diff-blank) 0 5px, var(--code-ground) 5px 10px)'
  },
  '.cm-collapsedLines': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    height: '28px',
    padding: '0 14px',
    fontFamily: 'Inter, -apple-system, sans-serif',
    fontSize: '12px',
    color: 'var(--text-muted)',
    background: 'var(--bg-raised)',
    cursor: 'default'
  },
  // The two arrows of the icon that expands.
  '.cm-collapsedLines::before': {
    content: '""',
    width: '16px',
    height: '16px',
    background: 'currentColor',
    clipPath: 'path("M4 5.6 8 1.6 12 5.6 11.1 6.5 8 3.4 4.9 6.5zM4 10.4 8 14.4 12 10.4 11.1 9.5 8 12.6 4.9 9.5z")'
  },
  '.cm-collapsedLines:hover': { color: 'var(--text-default)' }
})

/** The look of what differs, whose numbers have the ground of their lines. */
export const lineGrounds = [
  changes,
  look,

  StateField.define({
    create: groundsOf,
    update: (now, { startState, state }) =>
      getChunks(startState)?.chunks === getChunks(state)?.chunks ? now : groundsOf(state),
    provide: (field) => gutterLineClass.from(field)
  }),
  gutterWidgetClass.of((view, widget) => (widget.toDOM(view).className === 'cm-mergeSpacer' ? blank : null))
]
