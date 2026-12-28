import type { Node } from 'prosemirror-model'
import type { NodeView } from 'prosemirror-view'

import { isDiagram } from '@components/diagram'
import styles from '../editor.module.css'

/** What is drawn in the place of a diagram that is written as code. */
export interface DrawnDiagram {
  readonly diagram: string
}

/** A block of code. One that is a diagram is drawn as that, and has its code below it while the cursor is in it. */
export class DiagramView implements NodeView {
  readonly dom = document.createElement('div')
  readonly contentDOM = document.createElement('code')
  private readonly place = document.createElement('div')

  constructor(
    private node: Node,
    private readonly draw: (place: HTMLElement, drawn?: DrawnDiagram) => void,
    enter: () => void
  ) {
    this.dom.className = styles.code
    this.contentDOM.spellcheck = false
    this.place.contentEditable = 'false'
    this.place.className = styles.diagram
    this.place.addEventListener('mousedown', (event) => {
      if (event.button !== 0) {
        return
      }
      event.preventDefault()
      enter()
    })
    const code = document.createElement('pre')
    code.append(this.contentDOM)
    this.dom.append(this.place, code)
    this.show()
  }

  private show() {
    const { attrs, textContent } = this.node
    const isDrawn = isDiagram(attrs.language, textContent)
    this.dom.toggleAttribute('data-drawn', isDrawn)
    this.draw(this.place, isDrawn ? { diagram: textContent } : undefined)
  }

  update(node: Node) {
    if (node.type !== this.node.type) {
      return false
    }
    const isSame = node.eq(this.node)
    this.node = node
    if (!isSame) {
      this.show()
    }
    return true
  }

  /** What React draws in its place is nothing that the person wrote. */
  ignoreMutation(change: MutationRecord | { type: 'selection' }) {
    return change.type !== 'selection' && !this.contentDOM.contains(change.target)
  }

  stopEvent({ target }: Event) {
    return this.place.contains(target as globalThis.Node)
  }

  destroy() {
    this.draw(this.place)
  }
}
