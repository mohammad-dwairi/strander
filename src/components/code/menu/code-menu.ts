import { openSearchPanel } from '@codemirror/search'
import { Prec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { flushSync } from 'react-dom'

import type { Point } from '../editor'
import type { LineRange } from '../preview'

/** Closes a menu and then acts, for what needs the focus: nothing beside a menu can have it while that is open. */
export const afterClosing = (onClose: () => void, act: () => void) => () => {
  flushSync(onClose)
  act()
}

/** What can be done with the text of an editor from its menu, once that is closed. */
export interface TextActions {
  /** Nothing where nobody can write. */
  readonly cut?: () => void
  readonly copy: () => void
  /** Nothing where nobody can write. macOS asks once more before the page gets what another app copied. */
  readonly paste?: () => void
  readonly find: () => void
  /** Whether there is something to cut or to copy. */
  readonly isSelected: boolean
  /** The lines that something is selected in, or that of the cursor. */
  readonly lines: LineRange
  /** Whether the whole text is that one, whatever its lines end with. */
  readonly isSameAs: (text: string) => boolean
}

export const textActions = (view: EditorView): TextActions => {
  // The events of the clipboard follow, as with the keys, and the editor does the rest.
  const ask = (command: 'cut' | 'copy' | 'paste') => () => {
    view.focus()
    document.execCommand(command)
  }
  const { doc, readOnly, selection } = view.state
  const { from, to, empty } = selection.main
  const last = doc.lineAt(to)
  // Up to the start of a line is not in it.
  const isBefore = !empty && to === last.from
  return {
    cut: readOnly ? undefined : ask('cut'),
    copy: ask('copy'),
    paste: readOnly ? undefined : ask('paste'),
    find: () => void openSearchPanel(view),
    isSelected: !empty,
    lines: {
      from: doc.lineAt(from).number,
      to: last.number - (isBefore ? 1 : 0)
    },
    isSameAs: (text) => text.replace(/\r\n?/g, '\n') === doc.toString()
  }
}

/**
 * Puts the cursor where the right button was pressed, unless that is in what is selected. macOS selects the word there
 * before anybody hears of the press, and the editor would take that over a moment later.
 */
const select = (view: EditorView, point: Point) => {
  const at = view.posAtCoords(point, false)
  const { selection } = view.state
  const isSelected = selection.ranges.some(({ empty, from, to }) => !empty && from <= at && at <= to)
  view.focus()
  view.dispatch({
    selection: isSelected ? selection : { anchor: at },
    userEvent: 'select.pointer'
  })
  const { anchor, head } = view.state.selection.main
  const [start, end] = [view.domAtPos(anchor), view.domAtPos(head)]
  document.getSelection()?.setBaseAndExtent(start.node, start.offset, end.node, end.offset)
}

/** Calls `onMenu` when the menu of the text is asked for, with the right button or ⇧F10. What stands between lines has none. */
export const menuOfText = (onMenu: (view: EditorView, at: Point) => void) =>
  Prec.highest(
    EditorView.domEventHandlers({
      contextmenu: (event, view) => {
        const target = event.target as Element
        const line = target.closest('.cm-line')
        if (target !== view.contentDOM && !line) {
          return false
        }
        if (line && !view.contentDOM.contains(line)) {
          return false
        }
        const at = { x: event.clientX, y: event.clientY }
        select(view, at)
        onMenu(view, at)
        return true
      },
      keydown: ({ key, shiftKey }, view) => {
        if (key !== 'ContextMenu' && !(key === 'F10' && shiftKey)) {
          return false
        }
        const { left, bottom } = view.contentDOM.getBoundingClientRect()
        const cursor = view.coordsAtPos(view.state.selection.main.head)
        onMenu(view, {
          x: cursor?.left ?? left,
          y: cursor?.bottom ?? bottom
        })
        return true
      }
    })
  )
