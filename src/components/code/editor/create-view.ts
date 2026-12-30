import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { indentWithTab, isolateHistory } from '@codemirror/commands'
import { bracketMatching, foldGutter, indentOnInput, indentUnit } from '@codemirror/language'
import { Annotation, EditorState, type Extension, type Text, type Transaction } from '@codemirror/state'
import {
  crosshairCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  rectangularSelection,
  type ViewUpdate
} from '@codemirror/view'

import { plainKeys } from '../keys'
import { shownCode, signOf } from '../look'
import { besideLines, hearBesideLines } from './beside-lines'
import { besideOf, type BothViews, writable } from './both-views'
import { compared } from './change-marks'
import { linesOf } from './chosen-lines'
import { indentOf } from './indent'

/** What a view does because the other one did it. */
const isEcho = Annotation.define<boolean>()

/** What makes a transaction a step of its own to undo, because only the first view keeps the steps. */
const ownStep = (transaction: Transaction) => {
  const how = transaction.annotation(isolateHistory)
  return how ? [isolateHistory.of(how)] : []
}

/** Does in the other view what was done to the text in one. */
const echo = ({ first, second }: BothViews, transactions: readonly Transaction[], view: EditorView) => {
  const other = view === first ? second : first
  if (!other) {
    return
  }
  for (const tr of transactions) {
    if (tr.docChanged && !tr.annotation(isEcho)) {
      other.dispatch({ changes: tr.changes, annotations: [isEcho.of(true), ...ownStep(tr)] })
    }
  }
}

/** Tells whoever shows the editor what the person did in a view. */
const tell = (both: BothViews, update: ViewUpdate) => {
  const { view, docChanged, selectionSet, startState, state } = update
  const { onChange, onSelect } = both.props
  const isOwn = !update.transactions.some((tr) => tr.annotation(isEcho))
  if (docChanged && isOwn && !both.isReplacing) {
    onChange()
  }
  if (startState.field(compared) !== state.field(compared)) {
    besideOf(both, view)?.onMoved()
  }
  if (view === both.used && (docChanged || selectionSet)) {
    onSelect?.(linesOf(state))
  }
}

/** The arrow beside lines that can be folded, or are. */
const foldSign = (isOpen: boolean) => {
  const place = document.createElement('span')
  place.title = isOpen ? 'Fold line' : 'Unfold line'
  place.append(signOf(isOpen ? 'M4.5 6.5L8 10l3.5-3.5' : 'M6.5 4.5L10 8l-3.5 3.5', 12))
  return place
}

/** A view of the text. `steps` is what can be undone in it. */
export const createView = (both: BothViews, doc: string | Text, steps: Extension) => {
  const { name, text, canWrite, onSelect } = both.props
  const look = shownCode(name)
  const [marks, menu, keys] = besideLines(both)
  const view: EditorView = new EditorView({
    doc,
    extensions: [
      look.extensions,
      both.blame.extension,
      marks,
      foldGutter({ markerDOM: foldSign }),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      steps,
      rectangularSelection(),
      crosshairCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentUnit.of(indentOf(text)),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      menu,
      keys,
      keymap.of([...closeBracketsKeymap, ...plainKeys, indentWithTab]),
      EditorView.contentAttributes.of({
        'aria-label': name,
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'off'
      }),
      both.writing.of(writable(canWrite)),
      EditorView.updateListener.of((update) => tell(both, update)),
      EditorView.domEventHandlers({
        focus: (_event, view) => {
          if (view === both.used) {
            return
          }
          both.used = view
          onSelect?.(linesOf(view.state))
        }
      })
    ],
    dispatchTransactions: (transactions, view) => {
      view.update(transactions)
      echo(both, transactions, view)
    }
  })
  void look.colour(view, () => both.isDisposed || (view !== both.first && !both.second))
  hearBesideLines(both, view)
  return view
}
