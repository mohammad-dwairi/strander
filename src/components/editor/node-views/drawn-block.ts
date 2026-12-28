import type { Node } from 'prosemirror-model'
import type { NodeView } from 'prosemirror-view'

/** Draws something in a place of the text, or nothing there any more. */
export type DrawIn<Drawn> = (place: HTMLElement, drawn?: Drawn) => void

/** A block that can be drawn as something else than what is written in it, which stands above the words. */
export abstract class DrawnBlock<Drawn> implements NodeView {
  readonly dom = document.createElement('div')
  protected readonly place = document.createElement('div')

  /** `enter` puts the cursor into the block when what is drawn is pressed. */
  constructor(
    protected node: Node,
    readonly contentDOM: HTMLElement,
    private readonly draw: DrawIn<Drawn>,
    enter: () => void
  ) {
    this.place.contentEditable = 'false'
    this.place.addEventListener('mousedown', (event) => {
      // What it leads to is opened with a press of its own.
      const isControl = (event.target as Element).closest('button')
      if (event.button !== 0 || isControl) {
        return
      }
      event.preventDefault()
      enter()
    })
  }

  /** What is drawn of the block as it is now, or nothing when only its words are there. */
  protected abstract drawn(): Drawn | undefined

  protected show() {
    const drawn = this.drawn()
    this.dom.toggleAttribute('data-drawn', drawn !== undefined)
    this.draw(this.place, drawn)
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
