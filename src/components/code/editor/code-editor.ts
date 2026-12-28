import { history, isolateHistory, redo, undo } from '@codemirror/commands'
import { Compartment } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

import { difference } from '../changes'
import { placeIn } from '../place'
import { blaming } from './blame'
import { besideOf, type BothViews, eachView, writable } from './both-views'
import { compareWith } from './change-marks'
import { createView } from './create-view'
import { mountFirst, mountSecond } from './mount-views'
import type { CodeEditor, CodeEditorProps, Hearing } from './types'

/** The views of a text, of which the first one is there already. */
const viewsOf = (props: CodeEditorProps): BothViews => {
  const heard = new Map<EditorView, Hearing>()
  const shared: Omit<BothViews, 'first' | 'used'> = {
    props,
    writing: new Compartment(),
    blame: blaming((commit, view) => besideOf({ heard }, view)?.onCommit(commit)),
    heard,
    isReplacing: false,
    isDisposed: false,
    isAwaited: false
  }
  // The first view hears of the others only once it is there.
  const both = shared as BothViews
  both.first = createView(both, props.text, history())
  both.used = both.first
  return both
}

export const createCodeEditor = (props: CodeEditorProps): CodeEditor => {
  const both = viewsOf(props)
  const { first, writing, blame } = both
  return {
    mount: (host, hearing = () => undefined) =>
      first.dom.isConnected && host !== first.dom.parentElement && !both.second
        ? mountSecond(both, host, hearing)
        : mountFirst(both, host, hearing),
    text: () => first.state.doc,
    replace: (text) => {
      const change = difference(first.state.doc.toString(), text)
      if (!change) {
        return
      }
      both.isReplacing = true
      first.dispatch({ changes: change, userEvent: 'input.replace' })
      both.isReplacing = false
    },
    rewrite: (text) => {
      const change = difference(first.state.doc.toString(), text)
      if (change) {
        first.dispatch({ changes: change, annotations: isolateHistory.of('full'), userEvent: 'revert' })
      }
    },
    undo: () => void undo(first),
    redo: () => void redo(first),
    allowWriting: (canWrite) =>
      eachView(both, (view) => view.dispatch({ effects: writing.reconfigure(writable(canWrite)) })),
    compare: (text) => {
      both.before = text
      eachView(both, (view) => view.dispatch({ effects: compareWith(text) }))
    },
    blame: (lines) => {
      both.blamed = lines
      eachView(both, (view) => view.dispatch({ effects: blame.show(lines) }))
    },
    goTo: (place) => {
      const { used } = both
      const to = place && placeIn(first.state.doc, place)
      const effect = to && EditorView.scrollIntoView(to.from, { y: 'center' })
      // Selected from its end, so that the cursor is at its start.
      if (to) {
        used.dispatch({ selection: { anchor: to.to, head: to.from } })
      }
      if (used === first && effect) {
        both.kept = effect
      }
      if (used.dom.isConnected) {
        if (effect) {
          used.dispatch({ effects: effect })
        }
        used.focus()
      } else {
        both.isAwaited = true
      }
    },
    line: () => both.used.state.doc.lineAt(both.used.state.selection.main.head).number,
    focus: () => both.used.focus(),
    dispose: () => {
      both.isDisposed = true
      eachView(both, (view) => view.destroy())
    }
  }
}
