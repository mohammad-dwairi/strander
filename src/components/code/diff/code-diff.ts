import { goToNextChunk, goToPreviousChunk, MergeView } from '@codemirror/merge'
import { ChangeSet, EditorState, Text } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'

import { type Change, changesAt, difference, exactly, rollbackOf } from '../changes'
import { COMPARING } from '../editor'
import { codeKeys, plainKeys } from '../keys'
import { shownCode } from '../look'
import { menuOfText, textActions } from '../menu'
import { selectedLines } from '../place'
import type { DiffSide } from './diff-lines'
import { lineGrounds } from './diff-look'
import { putWritten } from './line-dragging'
import { LineNotes } from './line-notes'
import { type LineWriting, lineWriting, writeToSelection } from './line-writing'
import { rollbackSign } from './rollback-sign'
import { sharedBars } from './shared-bars'
import type { CodeDiff, CodeDiffProps, DiffMenu, DiffRollback } from './types'

const textOf = (text: string) => Text.of(text.split(/\r\n?|\n/))

export const createCodeDiff = ({ name, before, now, labels, hasNotes = false }: CodeDiffProps): CodeDiff => {
  let isDisposed = false
  let writing: LineWriting | undefined
  let rollback: DiffRollback | undefined
  let focused: DiffSide = 'after'
  let onMenu: ((menu: DiffMenu) => void) | undefined
  /** Nothing as long as the two sides are made, which look at each other. */
  const made: { view?: MergeView } = {}
  const changesNow = () => exactly(view.chunks, view.a.state.doc, view.b.state.doc)
  const rollBack = (wanted: readonly Change[]) => {
    if (!rollback || wanted.length === 0) {
      return false
    }
    const [before, now] = [view.a.state.doc, view.b.state.doc]
    const changes = wanted.map((change) => rollbackOf(change, before, now))
    const next = ChangeSet.of(changes, now.length).apply(now)
    rollback.onRollback(next.toString(), now.toString())
    return true
  }
  /** The button between the two sides, at the height of a change. */
  const rollbackButton = () => {
    const button = document.createElement('button')
    button.type = 'button'
    button.append(rollbackSign())
    button.title = 'Rollback'
    button.setAttribute('aria-label', 'Rollback of these lines')
    button.addEventListener('mousedown', (event) => {
      // The view would write into the side itself, and past the file.
      event.stopPropagation()
      event.preventDefault()
    })
    button.addEventListener('click', () => {
      const change = changesNow()[Number(button.dataset.chunk)]
      if (change) {
        rollBack([change])
      }
      // The button goes with the change, and ⌘Z is heard here.
      view.b.focus()
    })
    return button
  }
  const take = (what: 'onUndo' | 'onRedo') => () => {
    rollback?.[what]()
    return rollback !== undefined
  }
  const side = (which: DiffSide, doc: string, other: string, label: string) => {
    const code = shownCode(name)
    const changesHere = ({ state: { doc, selection } }: EditorView) =>
      changesAt(changesNow(), which === 'before' ? 'a' : 'b', doc, selection.ranges)
    const extensions = [
      code.extensions,
      hasNotes
        ? [
            lineWriting(which, () => writing),
            EditorView.domEventHandlers({
              focus: () => void (focused = which)
            })
          ]
        : [],
      lineGrounds(() => (which === 'before' ? made.view?.b.state.doc : made.view?.a.state.doc) ?? textOf(other)),
      which === 'after' ? sharedBars : [],
      EditorState.readOnly.of(true),
      EditorState.phrases.of({ '$ unchanged lines': '$ lines that did not change' }),
      codeKeys('diff', {
        comment: (view) => {
          if (!hasNotes || !writing) {
            return false
          }
          writeToSelection(view, which, () => writing)
          return true
        },
        rollbackLines: (view) => rollBack(changesHere(view))
      }),
      menuOfText((view, at) => {
        const { from, to } = selectedLines(view.state)
        const isTaken = writing?.takes(which, from) && writing.takes(which, to)
        const canRollBack = rollback && changesHere(view).length > 0
        onMenu?.({
          at,
          text: textActions(view),
          rollBack: canRollBack ? () => void rollBack(changesHere(view)) : undefined,
          write: isTaken ? () => writeToSelection(view, which, () => writing) : undefined
        })
      }),
      keymap.of([{ key: 'Mod-z', run: take('onUndo') }, { key: 'Mod-Shift-z', run: take('onRedo') }, ...plainKeys]),
      EditorView.contentAttributes.of({ 'aria-label': label })
    ]
    return { doc, extensions, colour: code.colour }
  }
  const a = side('before', before, now, labels.before)
  const b = side('after', now, before, labels.now)
  const view: MergeView = new MergeView({
    a,
    b,
    gutter: false,
    diffConfig: COMPARING,
    collapseUnchanged: { margin: 4, minSize: 8 }
  })
  made.view = view
  const notes = new LineNotes(view)
  void a.colour(view.a, () => isDisposed)
  void b.colour(view.b, () => isDisposed)

  const put = (editor: EditorView, text: string) => {
    const change = difference(editor.state.doc.toString(), text)
    if (change) {
      editor.dispatch({ changes: change })
    }
  }
  return {
    mount: (host) => {
      host.append(view.dom)
      return () => view.dom.remove()
    },
    show: (before, now) => {
      put(view.a, before)
      put(view.b, now)
      if (hasNotes) {
        notes.draw()
      }
    },
    toNext: () => void goToNextChunk(view.b),
    toPrevious: () => void goToPreviousChunk(view.b),
    addNote: (side, line, element) => {
      const remove = notes.add(side, line, element)
      return () => {
        if (!isDisposed) {
          remove()
        }
      }
    },
    markWritten: (lines) => {
      for (const [side, editor] of [
        ['before', view.a],
        ['after', view.b]
      ] as const) {
        editor.dispatch({ effects: putWritten.of(lines.filter((one) => one.side === side)) })
      }
    },
    letWrite: (now) => void (writing = now),
    letRollBack: (now) => {
      const isOther = !now !== !rollback
      rollback = now
      if (isOther) {
        view.reconfigure({
          revertControls: now && 'a-to-b',
          renderRevertControl: rollbackButton
        })
      }
    },
    hearMenu: (now) => void (onMenu = now),
    write: () => writeToSelection(focused === 'after' ? view.b : view.a, focused, () => writing),
    dispose: () => {
      isDisposed = true
      notes.dispose()
      view.destroy()
    }
  }
}
