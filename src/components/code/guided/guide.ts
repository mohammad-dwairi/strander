import { Compartment, EditorState } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'

import { difference } from '../changes'
import { shownCode } from '../look'
import type { LineRange } from '../place'
import { drawnLines, linesLook, type ShownLine } from '../preview'
import { Chip, type StepSign } from './chip'

/** What is shown of a file. Lines are counted in what is shown, from 1. */
export interface Guided {
  readonly lines: readonly ShownLine[]
  /** What the step is about. All else is fainter. Nothing for the whole file. */
  readonly focus?: LineRange
  readonly signs: readonly StepSign[]
  /** What the person looks at. When it is another one, they are led to the focus. */
  readonly stop: string
}

const look = EditorView.theme({
  '.cm-scroller': { cursor: 'text' },
  '&.cm-guided .cm-line:not(.cm-focusLine)': { opacity: '0.55' },
  // What is selected is drawn behind the lines, and stays in sight through this ground.
  '.cm-focusLine': { backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)' },
  '.cm-step': {
    height: '18px',
    marginLeft: '14px',
    padding: '0 7px',
    border: '0',
    borderRadius: '9px',
    background: 'none',
    boxShadow: 'inset 0 0 0 1px var(--accent)',
    color: 'inherit',
    cursor: 'pointer',
    font: '500 11px/18px var(--font-text)'
  },
  '.cm-step:hover': { backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)' },
  '.cm-step:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '1px' }
})

const focusLine = Decoration.line({ class: 'cm-focusLine' })

const textOf = (lines: readonly ShownLine[]) => lines.map(({ text }) => text).join('\n')

const drawn = ({ lines, focus, signs }: Guided, onStep: (step: number) => void) => [
  drawnLines(lines),
  EditorView.editorAttributes.of(focus ? { class: 'cm-guided' } : {}),
  EditorView.decorations.of(({ state: { doc } }) => {
    const last = Math.min(focus?.to ?? 0, doc.lines)
    const marked = Array.from({ length: Math.max(0, last - (focus?.from ?? 1) + 1) }, (_, at) =>
      focusLine.range(doc.line(focus!.from + at).from)
    )
    const chips = signs
      .filter(({ line }) => line <= doc.lines)
      .map((sign) => Decoration.widget({ widget: new Chip(sign, onStep), side: 1 }).range(doc.line(sign.line).to))
    return Decoration.set([...marked, ...chips], true)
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

/** Draws a file, to read alone, and leads the person through it. */
export const guide = (host: HTMLElement, name: string, onStep: (step: number) => void) => {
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
      view.dispatch({ changes, effects: step.reconfigure(drawn(guided, onStep)) })
      if (guided.stop !== stop) {
        stop = guided.stop
        view.dispatch({ effects: scrollTo(view, guided.focus) })
      }
    },
    dispose: () => {
      isDisposed = true
      view.destroy()
    }
  }
}
