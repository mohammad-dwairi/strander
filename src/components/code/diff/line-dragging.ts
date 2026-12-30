import { type EditorState, type Extension, RangeSet, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, gutterLineClass, GutterMarker, lineNumbers } from '@codemirror/view'

/** The first and the last of some lines, counted from 1. */
interface Lines {
  readonly from: number
  readonly to: number
}

/** The lines between where a drag began and where the pointer is, as far as each one after the other can be taken. */
export const reachOf = (start: number, pointed: number, takes: (line: number) => boolean): Lines => {
  const step = pointed < start ? -1 : 1
  let end = start
  while (end !== pointed && takes(end + step)) {
    end += step
  }
  return { from: Math.min(start, end), to: Math.max(start, end) }
}

const drag = StateEffect.define<Lines | null>()

/** Says which lines a person writes about right now. */
export const putWritten = StateEffect.define<readonly Lines[]>()

const dragged = StateField.define<Lines | null>({
  create: () => null,
  update: (value, { effects }) => effects.reduce((lines, effect) => (effect.is(drag) ? effect.value : lines), value)
})

const written = StateField.define<readonly Lines[]>({
  create: () => [],
  update: (value, { effects }) => effects.reduce((all, effect) => (effect.is(putWritten) ? effect.value : all), value)
})

const line = Decoration.line({ class: 'cm-written' })

const number = new (class extends GutterMarker {
  override elementClass = 'cm-written'
})()

/** The lines that somebody drags over or writes about. */
const linesOf = (state: EditorState) => {
  const now = state.field(dragged)
  return now ? [now, ...state.field(written)] : state.field(written)
}

/** Whether it is the last of some lines that somebody drags over or writes about. */
export const endsLines = (state: EditorState, line: number) => linesOf(state).some(({ to }) => to === line)

/** Where each of these lines starts. */
const startsOf = (state: EditorState) => {
  const { doc } = state
  const numbers = new Set<number>()
  for (const { from, to } of linesOf(state)) {
    for (let number = from; number <= Math.min(to, doc.lines); number += 1) {
      numbers.add(number)
    }
  }
  return [...numbers].sort((one, other) => one - other).map((number) => doc.line(number).from)
}

const look = EditorView.theme({
  '& :is(.cm-line, .cm-gutterElement).cm-written': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 16%, var(--bg-panel))'
  },
  // The bar stands before the numbers.
  '& .cm-gutter:first-child .cm-gutterElement.cm-written': { boxShadow: 'inset 3px 0 var(--accent)' }
})

interface Dragging {
  readonly takes: (line: number) => boolean
  /** Is told of the lines once the pointer is let go. */
  readonly onLines: (lines: Lines) => void
}

/** Follows the pointer from a line until it is let go. */
export const dragFrom = (view: EditorView, start: number, { takes, onLines }: Dragging) => {
  const show = (lines: Lines | null) => view.dispatch({ effects: drag.of(lines) })
  let lines: Lines = { from: start, to: start }
  show(lines)
  const move = ({ clientY }: MouseEvent) => {
    const { left } = view.contentDOM.getBoundingClientRect()
    const at = view.posAtCoords({ x: left + 1, y: clientY }, false)
    const next = reachOf(start, view.state.doc.lineAt(at).number, takes)
    if (next.from !== lines.from || next.to !== lines.to) {
      lines = next
      const end = view.state.doc.line(next.from < start ? next.from : next.to).from
      view.dispatch({ effects: [drag.of(next), EditorView.scrollIntoView(end)] })
    }
  }
  const drop = () => {
    window.removeEventListener('mousemove', move)
    show(null)
    onLines(lines)
  }
  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', drop, { once: true })
}

/** Lets a person drag over the numbers of lines to write about all of them. A press on one number alone does nothing. */
export const lineDragging = ({ takes, onLines }: Dragging): Extension => [
  dragged,
  written,
  look,
  EditorView.decorations.compute([dragged, written], (state) =>
    Decoration.set(startsOf(state).map((at) => line.range(at)))
  ),
  gutterLineClass.compute([dragged, written], (state) => RangeSet.of(startsOf(state).map((at) => number.range(at)))),
  lineNumbers({
    domEventHandlers: {
      mousedown: (view, block, event) => {
        const { number } = view.state.doc.lineAt(block.from)
        if ((event as MouseEvent).button !== 0 || !takes(number)) {
          return false
        }
        dragFrom(view, number, {
          takes,
          onLines: (lines) => {
            if (lines.to > lines.from) {
              onLines(lines)
            }
          }
        })
        return true
      }
    }
  })
]
