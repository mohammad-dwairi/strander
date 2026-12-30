import { syntaxTree } from '@codemirror/language'
import { type EditorState, Prec } from '@codemirror/state'
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'

import { functionsIn, namesIn } from './names'

/** All of a longer file is not looked through at each letter that is written. */
const MOST = 200_000

const textOf = (state: EditorState) => (from: number, to: number) => state.sliceDoc(from, to)

const functionsOf = (state: EditorState): ReadonlySet<string> =>
  state.doc.length > MOST ? new Set() : functionsIn(syntaxTree(state), textOf(state))

const draw = ({ state, visibleRanges }: EditorView, functions: ReadonlySet<string>) =>
  Decoration.set(
    visibleRanges.flatMap(({ from, to }) =>
      namesIn(syntaxTree(state), textOf(state), functions, from, to).map((name) =>
        Decoration.mark({ class: name.className }).range(name.from, name.to)
      )
    ),
    true
  )

const coloured = ViewPlugin.fromClass(
  class {
    names: DecorationSet
    private functions: ReadonlySet<string>

    constructor(view: EditorView) {
      this.functions = functionsOf(view.state)
      this.names = draw(view, this.functions)
    }

    update({ view, startState, state, viewportChanged }: ViewUpdate) {
      const isRead = syntaxTree(startState) !== syntaxTree(state)
      if (isRead) {
        this.functions = functionsOf(state)
      }
      if (isRead || viewportChanged) {
        this.names = draw(view, this.functions)
      }
    }
  },
  { decorations: ({ names }) => names }
)

/** Colours the names that the grammar leaves without a colour, or gives another one. Its colour is the one that counts then. */
export const nameColours = Prec.highest(coloured)
