import type { Node } from 'prosemirror-model'

import styles from '../editor.module.css'
import { type DrawIn, DrawnBlock } from './drawn-block'

/**
 * A block that is kept as Markdown, such as a footnote. What draws something is a text that is only read, and has its
 * signs once the cursor is in it.
 */
export class SourceView extends DrawnBlock<string> {
  constructor(node: Node, draw: DrawIn<string>, enter: () => void) {
    super(node, document.createElement('pre'), draw, enter)
    this.dom.className = styles.source
    this.contentDOM.spellcheck = false
    this.place.className = styles.drawn
    this.dom.append(this.contentDOM, this.place)
    this.show()
  }

  protected drawn() {
    return this.node.attrs.isDrawn ? this.node.textContent : undefined
  }
}
