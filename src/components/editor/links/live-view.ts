import type { Node } from 'prosemirror-model'
import type { NodeView } from 'prosemirror-view'

import type { LivePart } from '@components/links'
import styles from '../editor.module.css'

/** The place of a live part in the text, where React draws it. It is one block, which nobody writes in. */
export class LiveView implements NodeView {
  readonly dom = document.createElement('div')

  constructor(
    private node: Node,
    private readonly draw: (place: HTMLElement, part?: LivePart) => void
  ) {
    this.dom.className = styles.live
    this.dom.contentEditable = 'false'
    this.dom.dataset.part = ''
    draw(this.dom, node.attrs as LivePart)
  }

  update(node: Node) {
    if (node.type !== this.node.type) {
      return false
    }
    if (!node.eq(this.node)) {
      this.draw(this.dom, node.attrs as LivePart)
    }
    this.node = node
    return true
  }

  /** What React draws in it is nothing that the person wrote. */
  ignoreMutation() {
    return true
  }

  /** A press on a button of it is that of the button. Any other selects the block. */
  stopEvent({ target }: Event) {
    return target instanceof Element && target.closest('button') !== null
  }

  destroy() {
    this.draw(this.dom)
  }
}
