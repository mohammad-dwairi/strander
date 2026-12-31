import { getChunks } from '@codemirror/merge'
import { type EditorState, RangeSet, StateField, type Text } from '@codemirror/state'
import { Decoration, EditorView, gutterLineClass, GutterMarker, gutterWidgetClass } from '@codemirror/view'

import type { LineChange } from '../changes'
import { changeOfLine } from './line-changes'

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

/** The text of the other side, now. */
type Other = () => Text

/** The lines between two places that are not on both sides, with what was done to each. */
const changedLines = (state: EditorState, other: Other, start = 0, end = state.doc.length) => {
  const { chunks, side } = getChunks(state) ?? { chunks: [] }
  const { doc } = state
  // The one line of an empty text is none, and nothing was done to it.
  if (doc.length === 0) {
    return []
  }
  const found: { at: number; change: LineChange; isWhole: boolean }[] = []
  for (const chunk of chunks) {
    const [from, to] = side === 'a' ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB]
    const last = Math.min(to - 1, end, doc.length)
    let at = Math.max(from, start)
    while (at <= last) {
      const line = doc.lineAt(at)
      const docs = side === 'a' ? { a: doc, b: other() } : { a: other(), b: doc }
      found.push({
        at: line.from,
        ...changeOfLine(chunk, side === 'a' ? 'a' : 'b', line.number - doc.lineAt(from).number, docs)
      })
      at = line.to + 1
    }
  }
  return found
}

const groundsOf = (state: EditorState, other: Other) =>
  RangeSet.of(changedLines(state, other).map(({ at, change }) => grounds[change].range(at)))

/** Says of each line in sight that is not on both sides what was done to it. */
const changes = (other: Other) =>
  EditorView.decorations.of(({ state, viewport }) =>
    Decoration.set(
      changedLines(state, other, viewport.from, viewport.to).map(({ at, change, isWhole }) =>
        Decoration.line({
          attributes: { 'data-change': change, ...(isWhole && { 'data-whole': '' }) }
        }).range(at)
      )
    )
  )

const WORDS = '[data-change=modified]:not([data-whole]) .cm-changedText'

const look = EditorView.theme({
  '.cm-scroller': { cursor: 'text' },
  '&.cm-merge-a .cm-changedLine, &.cm-merge-b .cm-changedLine': { background: 'none' },
  '&.cm-merge-a .cm-changedLine[data-change=modified], &.cm-merge-b .cm-changedLine[data-change=modified]': {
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
  [`&.cm-merge-a ${WORDS}, &.cm-merge-b ${WORDS}`]: {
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
  // One bar of `shared-bars.ts` stands over those of both sides.
  '.cm-collapsedLines': {
    boxSizing: 'border-box',
    height: '28px',
    padding: '0',
    overflow: 'hidden',
    color: 'transparent',
    background: 'var(--bg-raised)',
    cursor: 'default'
  },
  '.cm-collapsedLines::before, .cm-collapsedLines::after': { display: 'none' }
})

/** The look of what differs, whose numbers have the ground of their lines. */
export const lineGrounds = (other: Other) => [
  changes(other),
  look,
  StateField.define({
    create: (state) => groundsOf(state, other),
    update: (now, { startState, state }) =>
      getChunks(startState)?.chunks === getChunks(state)?.chunks ? now : groundsOf(state, other),
    provide: (field) => gutterLineClass.from(field)
  }),
  gutterWidgetClass.of((view, widget) => (widget.toDOM(view).className === 'cm-mergeSpacer' ? blank : null))
]
