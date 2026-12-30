import type { Node } from 'prosemirror-model'
import type { NodeView } from 'prosemirror-view'

import { markdownStyles as markdown } from '@components/markdown'

/** An answer, with the sign of one that is not given yet, which React draws. Whether it is given is told by its words: see `looks.ts`. */
export class AnswerView implements NodeView {
  readonly dom = document.createElement('section')
  readonly contentDOM = document.createElement('div')
  private readonly sign = document.createElement('span')

  constructor(
    private readonly node: Node,
    private readonly draw: (place: HTMLElement, icon?: 'answer') => void
  ) {
    this.dom.ariaLabel = 'Answer'
    this.sign.contentEditable = 'false'
    this.sign.className = markdown.sign
    this.dom.append(this.sign, this.contentDOM)
    draw(this.sign, 'answer')
  }

  update(node: Node) {
    return node.sameMarkup(this.node)
  }

  /** What React draws in the sign is nothing that the person wrote. */
  ignoreMutation(change: MutationRecord | { type: 'selection' }) {
    return change.type !== 'selection' && !this.contentDOM.contains(change.target)
  }

  destroy() {
    this.draw(this.sign)
  }
}
