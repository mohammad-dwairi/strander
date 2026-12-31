import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'

import { difference } from '../changes'
import { shownCode } from '../look'
import type { LineRange } from '../place'
import { drawnLines, linesLook, type ShownLine } from '../preview'
import { type OnPick, pickingOf } from './picking'

/** What is shown of a file. Lines are counted in what is shown, from 1. */
export interface Guided {
  readonly lines: readonly ShownLine[]
  /** What the step is about. All else is fainter. Nothing for the whole file. */
  readonly focus?: LineRange
  /** Those of them that some words of the step are about, while these are pointed at. All else is fainter then. */
  readonly lit?: LineRange
  /** Whether they are led to these, and not to all that the step is about. */
  readonly isLed: boolean
  /** Whether the person says which lines count, by dragging over them or with the keys. */
  readonly isPicked?: boolean
  /** What the person looks at. When it is another one, they are led there. */
  readonly stop: string
}

const look = EditorView.theme({
  '&': { height: 'auto', minHeight: '0' },
  '.cm-scroller': { cursor: 'text' },
  '.cm-line, .cm-lineNumbers .cm-gutterElement': { transition: 'opacity 0.16s' },
  '&.cm-guided .cm-line:not(.cm-focusLine), &.cm-lit .cm-line:not(.cm-litLine)': { opacity: '0.45' },
  // What is selected is drawn behind the lines, and stays in sight through this ground.
  '.cm-litLine': { backgroundColor: 'color-mix(in srgb, var(--accent) 17%, transparent)' },
  '&.cm-picking .cm-scroller, &.cm-picking .cm-gutters': { cursor: 'pointer' },
  '&.cm-picking .cm-line:hover:not(.cm-litLine, .cm-pickedLine)': { backgroundColor: 'var(--code-line)' },
  '&.cm-picking .cm-focusLine': { boxShadow: 'inset 3px 0 color-mix(in srgb, var(--accent) 60%, transparent)' },
  // Those that are dragged over, which are lines and no words.
  '&.cm-picking .cm-line.cm-pickedLine': {
    opacity: '1',
    backgroundColor: 'color-mix(in srgb, var(--accent) 24%, transparent)'
  },
  '&.cm-picking .cm-selectionLayer': { display: 'none' }
})

const marks = { focus: Decoration.line({ class: 'cm-focusLine' }), lit: Decoration.line({ class: 'cm-litLine' }) }

const textOf = (lines: readonly ShownLine[]) => lines.map(({ text }) => text).join('\n')

const drawn = ({ lines, focus, lit, isPicked }: Guided, picking: Extension) => [
  drawnLines(lines),
  isPicked ? picking : [],
  EditorView.editorAttributes.of({
    class: [focus && 'cm-guided', lit && 'cm-lit', isPicked && 'cm-picking'].filter(Boolean).join(' ')
  }),
  EditorView.decorations.of(({ state: { doc } }) => {
    const marked = (range: LineRange | undefined, mark: Decoration) =>
      range
        ? Array.from({ length: Math.max(0, Math.min(range.to, doc.lines) - range.from + 1) }, (_, at) =>
            mark.range(doc.line(range.from + at).from)
          )
        : []
    return Decoration.set([...marked(focus, marks.focus), ...marked(lit, marks.lit)], true)
  })
]

/** The space above lines that are too many for the middle, so that the line before them is in sight. */
const ABOVE = 42

/** Goes to the start of a line, so that nothing moves to the side. */
const scrollTo = (view: EditorView, focus?: LineRange) => {
  const { doc } = view.state
  if (!focus || focus.from > doc.lines) {
    return EditorView.scrollIntoView(0, { y: 'start' })
  }
  const { from } = focus
  const to = Math.min(focus.to, doc.lines)
  const isTall = (to - from + 1) * view.defaultLineHeight > view.scrollDOM.clientHeight - 2 * ABOVE
  return isTall
    ? EditorView.scrollIntoView(doc.line(from).from, { y: 'start', yMargin: ABOVE })
    : EditorView.scrollIntoView(doc.line(Math.floor((from + to) / 2)).from, { y: 'center' })
}

/** Draws a file, to read alone, and leads the person through it. `onPick` hears which lines they took. */
export const guide = (host: HTMLElement, name: string, onPick: OnPick) => {
  const picking = pickingOf(onPick)
  let isDisposed = false
  let stop: string | undefined
  const code = shownCode(name)
  const step = new Compartment()
  const view = new EditorView({
    parent: host,
    state: EditorState.create({
      extensions: [
        code.extensions,
        look,
        linesLook,
        step.of([]),
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.contentAttributes.of({ 'aria-label': name })
      ]
    })
  })
  void code.colour(view, () => isDisposed)
  return {
    show: (guided: Guided) => {
      // Only what is different is put in, so that the person stays where they read when the file is saved elsewhere.
      const changes = difference(view.state.doc.toString(), textOf(guided.lines))
      view.dispatch({ changes, effects: step.reconfigure(drawn(guided, picking)) })
      if (guided.stop !== stop) {
        stop = guided.stop
        view.dispatch({ effects: scrollTo(view, guided.isLed ? guided.lit : guided.focus) })
      }
    },
    dispose: () => {
      isDisposed = true
      view.destroy()
    }
  }
}
