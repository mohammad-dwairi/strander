import { redo, undo } from '@codemirror/commands'
import { Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'

import { type BothViews, writable } from './both-views'
import { compareWith } from './change-marks'
import { createView } from './create-view'
import type { Hearing } from './types'

/** Draws the first view, which keeps its place on the page until it is drawn again. */
export const mountFirst = (both: BothViews, host: HTMLElement, hearing: Hearing) => {
  const { first, heard } = both
  heard.set(first, hearing)
  host.append(first.dom)
  if (both.kept) {
    first.dispatch({ effects: both.kept })
  }
  if (both.isAwaited) {
    first.focus()
  }
  // The editor scrolls when it is drawn, and it can be taken away and put back before that.
  const drawn = requestAnimationFrame(() => (both.isAwaited = false))
  return () => {
    cancelAnimationFrame(drawn)
    if (both.isDisposed) {
      return
    }
    if (!both.isAwaited) {
      both.kept = first.scrollSnapshot()
    }
    first.dom.remove()
    heard.delete(first)
    both.used = both.second ?? first
  }
}

/** Lets a second view undo the steps of the first one, by the keys and by the menu of the system. */
const stepsOf = (first: EditorView) => {
  const step = (command: typeof undo) => () => command(first)
  return Prec.highest([
    keymap.of([
      { key: 'Mod-z', run: step(undo), preventDefault: true },
      { key: 'Mod-Shift-z', run: step(redo), preventDefault: true },
      { key: 'Mod-y', run: step(redo), preventDefault: true }
    ]),
    EditorView.domEventHandlers({
      beforeinput: ({ inputType }) => {
        const command = { historyUndo: undo, historyRedo: redo }[inputType]
        command?.(first)
        return command !== undefined
      }
    })
  ])
}

/** Draws a second view, which starts where the first one is. */
export const mountSecond = (both: BothViews, host: HTMLElement, hearing: Hearing) => {
  const { first, heard } = both
  const view = createView(both, first.state.doc, stepsOf(first))
  both.second = view
  heard.set(view, hearing)
  host.append(view.dom)
  const { main } = first.state.selection
  view.dispatch({
    selection: main,
    effects: [
      both.writing.reconfigure(writable(!first.state.readOnly)),
      compareWith(both.before),
      both.blame.show(both.blamed),
      EditorView.scrollIntoView(main.head, { y: 'center' })
    ]
  })
  return () => {
    if (both.isDisposed) {
      return
    }
    both.second = undefined
    heard.delete(view)
    both.used = first
    // The person was in this one alone, so the file is opened there again.
    if (!first.dom.isConnected) {
      first.dispatch({ selection: view.state.selection })
      both.kept = view.scrollSnapshot()
    }
    view.destroy()
  }
}
