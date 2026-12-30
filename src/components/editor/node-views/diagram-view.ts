import type { Node } from 'prosemirror-model'

import { isDiagram } from '@components/diagram'
import styles from '../editor.module.css'
import { type DrawIn, DrawnBlock } from './drawn-block'

/** What is drawn in the place of a diagram that is written as code. */
export interface DrawnDiagram {
  readonly diagram: string
}

/** A block of code. One that is a diagram is drawn as that, and has its code below it while the cursor is in it. */
export class DiagramView extends DrawnBlock<DrawnDiagram> {
  constructor(node: Node, draw: DrawIn<DrawnDiagram>, enter: () => void) {
    super(node, document.createElement('code'), draw, enter)
    this.dom.className = styles.code
    this.contentDOM.spellcheck = false
    this.place.className = styles.diagram
    const code = document.createElement('pre')
    code.append(this.contentDOM)
    if (node.attrs.language) {
      code.dataset.language = node.attrs.language as string
    }
    this.dom.append(this.place, code)
    this.show()
  }

  protected drawn() {
    const { attrs, textContent } = this.node
    return isDiagram(attrs.language, textContent) ? { diagram: textContent } : undefined
  }
}
