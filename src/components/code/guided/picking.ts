import { standardKeymap } from '@codemirror/commands'
import { Decoration, EditorView, keymap, ViewPlugin } from '@codemirror/view'

import { type LineRange, selectedLines } from '../place'

/** Hears which lines the person took, and whether they went over them and did not only press one. */
export type OnPick = (lines: LineRange, isDrag: boolean) => void

const picked = Decoration.line({ class: 'cm-pickedLine' })

/** The number of the line that is at a height of the window, or of the nearest one. */
const lineAt = (view: EditorView, { clientY }: MouseEvent) =>
  view.state.doc.lineAt(view.lineBlockAtHeight(clientY - view.documentTop).from).number

/** Selects whole lines, from the one where a drag began to the one where it is, which stays in sight. */
const selectLines = (view: EditorView, start: number, end: number) => {
  const { doc } = view.state
  const [first, last] = [doc.line(start), doc.line(end)]
  const isUp = end < start
  view.dispatch({
    selection: { anchor: isUp ? first.to : first.from, head: isUp ? last.from : last.to },
    scrollIntoView: true
  })
}

/** Lets the person drag over whole lines, also beside them, or select some with the keys and press Return. */
export const pickingOf = (onPick: OnPick) => {
  const take = (view: EditorView, isDrag: boolean) => {
    const lines = selectedLines(view.state)
    view.dispatch({ selection: { anchor: view.state.selection.main.head } })
    onPick(lines, isDrag)
    return true
  }
  const dragging = ViewPlugin.define((view) => {
    const stop = new AbortController()
    let endDrag = () => {}
    const start = (event: MouseEvent) => {
      if (event.button !== 0) {
        return
      }
      endDrag()
      // The editor would select words.
      event.preventDefault()
      event.stopPropagation()
      view.contentDOM.focus({ preventScroll: true })
      const from = lineAt(view, event)
      let isDrag = false
      const move = (event: MouseEvent) => {
        const to = lineAt(view, event)
        isDrag ||= to !== from
        if (isDrag) {
          selectLines(view, from, to)
        }
      }
      // Taken away by hand: WebKit can lose a signal that `AbortSignal.any` made, and every later press would end this drag again.
      endDrag = () => {
        window.removeEventListener('mousemove', move)
        window.removeEventListener('mouseup', up)
      }
      const up = () => {
        endDrag()
        take(view, isDrag)
      }
      selectLines(view, from, from)
      window.addEventListener('mousemove', move)
      window.addEventListener('mouseup', up)
    }
    view.scrollDOM.addEventListener('mousedown', start, { capture: true, signal: stop.signal })
    return {
      destroy: () => {
        endDrag()
        stop.abort()
      }
    }
  })
  return [
    dragging,
    EditorView.contentAttributes.of({
      tabindex: '0',
      'aria-description': 'Select lines and press Return to take them'
    }),
    EditorView.decorations.compute(['selection'], (state) => {
      if (state.selection.main.empty) {
        return Decoration.none
      }
      const { from, to } = selectedLines(state)
      return Decoration.set(
        Array.from({ length: to - from + 1 }, (_, at) => picked.range(state.doc.line(from + at).from))
      )
    }),
    keymap.of([{ key: 'Enter', run: (view) => take(view, true) }, ...standardKeymap])
  ]
}
