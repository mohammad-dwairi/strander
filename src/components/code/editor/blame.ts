import { Compartment, type Extension, Prec } from '@codemirror/state'
import { EditorView, gutter, GutterMarker } from '@codemirror/view'

import { lineBefore } from '../changes'
import { compared } from './change-marks'

/** Who wrote a line, and with what. */
export interface BlamedLine {
  /** The hash of the commit. */
  readonly commit: string
  readonly date: string
  readonly author: string
  /** All that there is to say of the commit, for whoever rests on it. */
  readonly details: string
}

/** The lines of the text that the editor is compared with, in their order. */
export type Blamed = readonly (BlamedLine | undefined)[]

class Mark extends GutterMarker {
  constructor(
    readonly line: BlamedLine,
    /** Whether the line above came with another commit. The names are not said again below it. */
    readonly isFirst: boolean
  ) {
    super()
  }
  override eq(other: Mark) {
    return other.line === this.line && other.isFirst === this.isFirst
  }
  override toDOM() {
    const mark = document.createElement('span')
    mark.className = 'cm-blame'
    mark.title = this.line.details
    if (!this.isFirst) {
      return mark
    }
    const date = document.createElement('span')
    date.className = 'cm-blameDate'
    date.textContent = this.line.date
    const author = document.createElement('span')
    author.className = 'cm-blameAuthor'
    author.textContent = this.line.author
    mark.append(date, author)
    return mark
  }
}

const look = EditorView.theme({
  '.cm-blames': {
    width: '184px',
    borderRight: '1px solid var(--line-soft)',
    fontFamily: 'Inter, -apple-system, sans-serif',
    fontSize: '11px'
  },
  '.cm-blames .cm-gutterElement': { padding: '0 10px 0 12px' },
  '.cm-blame': {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '100%',
    whiteSpace: 'nowrap'
  },
  '.cm-blame:hover': { color: 'var(--code-text)' },
  '.cm-blameDate': { flex: 'none', width: '72px' },
  '.cm-blameAuthor': { overflow: 'hidden', textOverflow: 'ellipsis' }
})

/** The commit of each line, before the numbers of the lines. A line that was changed since has none. */
const blameGutter = (blamed: Blamed, onCommit: (commit: string, view: EditorView) => void): Extension => {
  const lineAt = (view: EditorView, position: number) => {
    const { before, changes } = view.state.field(compared) ?? {}
    const line = before && lineBefore(changes!, before, position)
    return line === undefined ? undefined : blamed[line - 1]
  }
  return [
    Prec.high(
      gutter({
        class: 'cm-blames',
        lineMarker: (view, { from }) => {
          const line = lineAt(view, from)
          return line ? new Mark(line, from === 0 || lineAt(view, from - 1) !== line) : null
        },
        lineMarkerChange: ({ startState, state }) => startState.field(compared) !== state.field(compared),
        domEventHandlers: {
          click: (view, { from }) => {
            const line = lineAt(view, from)
            if (line) {
              onCommit(line.commit, view)
            }
            return line !== undefined
          }
        }
      })
    ),
    look
  ]
}

/** Shows who wrote the lines of an editor, or nobody, from now on. */
export const blaming = (onCommit: (commit: string, view: EditorView) => void) => {
  const place = new Compartment()
  return {
    extension: place.of([]),
    show: (blamed?: Blamed) => place.reconfigure(blamed ? blameGutter(blamed, onCommit) : [])
  }
}

export type Blaming = ReturnType<typeof blaming>
