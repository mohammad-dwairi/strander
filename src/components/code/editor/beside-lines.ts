import type { BlockInfo, EditorView } from '@codemirror/view'

import type { Change } from '../changes'
import { changesAt } from '../changes'
import { codeKeys } from '../keys'
import { menuOfText, textActions } from '../menu'
import { besideOf, type BothViews } from './both-views'
import { changeBeside, changeMarks, compared, rollBackHere, stepChange } from './change-marks'
import { shownChange } from './shown-change'

/** The mark of a change was pressed: what is said of it opens below its last line. */
const pressChange = (both: BothViews, view: EditorView, line: BlockInfo, change: Change) => {
  const { left, bottom } = view.scrollDOM.getBoundingClientRect()
  const gutters = view.scrollDOM.querySelector('.cm-gutters')
  const end = view.lineBlockAt(Math.min(Math.max(change.fromB, change.toB - 1), view.state.doc.length))
  const below = view.documentTop + end.bottom
  // It gets the focus back once what opens is closed.
  view.focus()
  besideOf(both, view)?.onChange(shownChange(view, change), {
    x: gutters?.getBoundingClientRect().right ?? left,
    // Under all of it, unless its end is out of sight.
    y: below <= bottom ? below : view.documentTop + line.bottom
  })
}

/** What can be asked of the lines: the marks of changes, the menu of the text, and the keys that do the same. */
export const besideLines = (both: BothViews) => [
  changeMarks((view, line, change) => pressChange(both, view, line, change)),
  menuOfText((view, at) => {
    const { doc, selection } = view.state
    const { changes = [] } = view.state.field(compared) ?? {}
    const [change] = changesAt(changes, 'b', doc, selection.ranges)
    const shown = change && shownChange(view, change)
    besideOf(both, view)?.onMenu({
      at,
      change: shown && { ...shown, rollBack: shown.rollBack && (() => void rollBackHere(view)) },
      text: textActions(view)
    })
  }),
  codeKeys('code', {
    rollbackLines: rollBackHere,
    nextChange: stepChange(1),
    previousChange: stepChange(-1),
    blame: (view) => {
      const beside = besideOf(both, view)
      beside?.onBlame()
      return beside !== undefined
    }
  })
]

/** Hears of the menu beside the lines. An editor hears of nothing beside its text by itself. */
export const hearBesideLines = (both: BothViews, view: EditorView) =>
  view.scrollDOM.addEventListener('contextmenu', (event) => {
    const { target, clientX: x, clientY: y } = event
    const beside = besideOf(both, view)
    if (!beside || !(target as Element).closest('.cm-gutters')) {
      return
    }
    event.preventDefault()
    const change = changeBeside(view, view.lineBlockAtHeight(y - view.documentTop))
    view.focus()
    beside.onMenu({ at: { x, y }, change: change && shownChange(view, change) })
  })
