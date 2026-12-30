import { type EditorState, type Extension, Prec, StateEffect, StateField } from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView, gutter, GutterMarker } from '@codemirror/view'

import type { DiffLines, DiffSide } from './diff-lines'
import { dragFrom, endsLines, lineDragging } from './line-dragging'
import { putNotes } from './line-notes'

/** Who writes beside lines: where they can, and what happens once they ask for it. */
export interface LineWriting {
  readonly takes: (side: DiffSide, line: number) => boolean
  /** Nothing when the lines that are selected cannot be written to. */
  readonly onLines: (lines?: DiffLines) => void
}

const notes = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (value, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(putNotes)) {
        return effect.value
      }
    }
    return value.map(transaction.changes)
  },
  provide: (field) => EditorView.decorations.from(field)
})

/** The line under the pointer. */
const point = StateEffect.define<number>()

const pointed = StateField.define<number>({
  create: () => 0,
  update: (value, transaction) =>
    transaction.effects.reduce((line, effect) => (effect.is(point) ? effect.value : line), value)
})

const plus = new (class extends GutterMarker {
  override toDOM() {
    const mark = document.createElement('span')
    mark.className = 'cm-note'
    mark.textContent = '+'
    return mark
  }
})()

/** The lines that are selected, or the one with the cursor. */
export const selectedLines = ({ doc, selection: { main } }: EditorState) => {
  const from = doc.lineAt(main.from).number
  const last = doc.lineAt(main.to)
  // A selection that ends at the start of a line has nothing of it.
  const to = main.to === last.from && last.number > from ? last.number - 1 : last.number
  return { from, to }
}

const look = EditorView.theme({
  '.cm-notes': { width: '24px' },
  '.cm-notes .cm-gutterElement': { cursor: 'default' },
  '.cm-note': {
    display: 'block',
    width: '18px',
    height: '18px',
    margin: '1px 0 0 5px',
    borderRadius: '6px',
    color: 'var(--on-colour)',
    background: 'var(--action)',
    fontSize: '15px',
    lineHeight: '18px',
    textAlign: 'center'
  },
  '.cm-noteRoom': { background: 'var(--diff-blank)' }
})

/** Lets a person write beside the lines of one side. */
export const lineWriting = (side: DiffSide, writing: () => LineWriting | undefined): Extension => {
  const pointAt = (view: EditorView, position: number | null) => {
    const line = position === null ? 0 : view.state.doc.lineAt(position).number
    if (line !== view.state.field(pointed)) {
      view.dispatch({ effects: point.of(line) })
    }
  }
  const takes = (line: number) => writing()?.takes(side, line) ?? false
  const onLines = (lines: { readonly from: number; readonly to: number }) => writing()?.onLines({ side, ...lines })
  return [
    notes,
    pointed,
    look,
    // It stands before the numbers.
    Prec.high(
      gutter({
        class: 'cm-notes',
        lineMarker: (view, block) => {
          const { number } = view.state.doc.lineAt(block.from)
          const { state } = view
          return endsLines(state, number) || (number === state.field(pointed) && takes(number)) ? plus : null
        },
        lineMarkerChange: ({ transactions }) => transactions.some(({ effects }) => effects.length > 0),
        domEventHandlers: {
          mousemove: (view, block) => {
            pointAt(view, block.from)
            return false
          },
          mousedown: (view, block) => {
            const line = view.state.doc.lineAt(block.from).number
            if (!takes(line)) {
              return false
            }
            const { from, to } = selectedLines(view.state)
            const isAll = !view.state.selection.main.empty && from <= line && line <= to && takes(from) && takes(to)
            // Held down, it takes the lines that it is dragged over. Let go at once, those that are selected.
            dragFrom(view, line, {
              takes,
              onLines: (lines) => onLines(isAll && lines.from === lines.to ? { from, to } : lines)
            })
            return true
          }
        }
      })
    ),
    lineDragging({ takes, onLines }),
    EditorView.domEventHandlers({
      mousemove: ({ clientX: x, clientY: y }, view) => pointAt(view, view.posAtCoords({ x, y }, false)),
      mouseleave: (_, view) => pointAt(view, null)
    })
  ]
}

/** Writes beside the lines that are selected, or that the cursor is in. */
export const writeToSelection = (view: EditorView, side: DiffSide, writing: () => LineWriting | undefined) => {
  const { from, to } = selectedLines(view.state)
  const now = writing()
  const isTaken = now?.takes(side, from) && now.takes(side, to)
  now?.onLines(isTaken ? { side, from, to } : undefined)
}
