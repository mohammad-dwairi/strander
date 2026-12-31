import { Selection } from 'prosemirror-state'
import type { EditorProps, EditorView } from 'prosemirror-view'

import type { Level } from '../kinds'
import { LiveView } from '../links'
import { AnswerView, DiagramView, NoteView, SourceView } from '../node-views'
import { TableView } from '../table'
import type { Draw } from './use-drawings'

/** Puts the cursor at the start of a block that is drawn, which has what is written in it from then on. */
const enter = (view: EditorView, getPos: () => number | undefined) => {
  const at = getPos()
  if (at === undefined) {
    return
  }
  const { doc, tr } = view.state
  view.dispatch(tr.setSelection(Selection.near(doc.resolve(at + 1))))
  view.focus()
}

/** The views of the blocks that are more than an element. `definitions` are the addresses that a text can name. */
export const nodeViewsFor = (level: Level, definitions: string, draw: Draw): EditorProps['nodeViews'] => ({
  heading: (node) => {
    const isLarge = level === 2 && (node.attrs.level as number) <= 2
    const dom = document.createElement(isLarge ? 'h2' : 'h3')
    return { dom, contentDOM: dom }
  },
  live: (node) => new LiveView(node, draw),
  answer: (node) => new AnswerView(node, (place, icon) => draw(place, icon && { icon })),
  note: (node) => new NoteView(node, (place, icon) => draw(place, icon && { icon })),
  table: (node, view, getPos) => new TableView(node, draw, () => enter(view, getPos)),
  code_block: (node, view, getPos) => new DiagramView(node, draw, () => enter(view, getPos)),
  source: (node, view, getPos) =>
    new SourceView(
      node,
      (place, text) => draw(place, text === undefined ? undefined : `${text}\n\n${definitions}`),
      () => enter(view, getPos)
    )
})
