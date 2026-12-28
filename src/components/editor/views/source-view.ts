import type { Node } from 'prosemirror-model'
import { TextSelection } from 'prosemirror-state'
import type { EditorView, NodeView } from 'prosemirror-view'

import styles from '../editor.module.css'

/** The place where Markdown is drawn while nobody writes in it, and the Markdown. */
export interface Drawing {
  readonly place: HTMLElement
  readonly text: string
}

/**
 * A block that is kept as Markdown, such as a table: drawn as a text that is only read, and with its signs once the
 * cursor is in it.
 */
export class SourceView implements NodeView {
  readonly dom = document.createElement('div')
  readonly contentDOM = document.createElement('pre')
  private readonly place = document.createElement('div')

  constructor(
    private node: Node,
    view: EditorView,
    getPos: () => number | undefined,
    private readonly draw: (place: HTMLElement, text?: string) => void
  ) {
    this.dom.className = styles.source
    this.contentDOM.spellcheck = false
    this.dom.append(this.contentDOM)
    if (!node.attrs.isDrawn) {
      return
    }
    this.dom.dataset.drawn = ''
    this.place.contentEditable = 'false'
    this.place.className = styles.drawn
    this.place.addEventListener('mousedown', (event) => {
      const at = getPos()
      if (at === undefined || event.button !== 0) {
        return
      }
      event.preventDefault()
      const inside = TextSelection.create(view.state.doc, at + 1)
      view.dispatch(view.state.tr.setSelection(inside))
      view.focus()
    })
    this.dom.append(this.place)
    draw(this.place, node.textContent)
  }

  update(node: Node) {
    if (!node.sameMarkup(this.node)) {
      return false
    }
    const isSame = node.textContent === this.node.textContent
    this.node = node
    if (node.attrs.isDrawn && !isSame) {
      this.draw(this.place, node.textContent)
    }
    return true
  }

  /** What React draws in its place is nothing that the person wrote. */
  ignoreMutation(change: { target: globalThis.Node }) {
    return !this.contentDOM.contains(change.target)
  }

  stopEvent(event: Event) {
    return this.place.contains(event.target as globalThis.Node)
  }

  destroy() {
    this.draw(this.place)
  }
}
