import { Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import type { EditorProps } from '../editor'

/** Gives the text the focus, with the cursor where it is to start, unless the person writes in another field by then. */
export const focusAt = (view: EditorView, start: EditorProps['startsAt']) => {
  if (document.activeElement?.matches('input, textarea, [contenteditable=true]')) {
    return
  }
  if (start) {
    const { doc, tr } = view.state
    const at = start !== 'end' && view.posAtCoords({ left: start.x, top: start.y })
    view.dispatch(tr.setSelection(at ? Selection.near(doc.resolve(at.pos)) : Selection.atEnd(doc)))
  }
  view.focus()
}
