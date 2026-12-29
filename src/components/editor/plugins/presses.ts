import { NodeSelection, Plugin } from 'prosemirror-state'

import { toggleTask } from '../commands'
import { nodes } from '../schema'
import { clearCells } from '../table'

/** What is done with a block as a whole: a press ticks a task, and nothing takes a block away by accident. */
export const presses = new Plugin({
  props: {
    // Typing over a block that is selected whole would take it away.
    handleTextInput: (view, _from, _to, text) => {
      const cells = clearCells(view.state)
      if (cells) {
        view.dispatch(cells.insertText(text))
      }
      return cells !== undefined || view.state.selection instanceof NodeSelection
    },
    handleDOMEvents: {
      mousedown: (view, event) => {
        const box = (event.target as Element).closest('[role=checkbox]')
        if (!box) {
          return false
        }
        event.preventDefault()
        const at = view.posAtDOM(box.parentElement!, 0) - 1
        const $in = view.state.doc.resolve(at + 1)
        for (let depth = $in.depth; depth > 0; depth -= 1) {
          if ($in.node(depth).type === nodes.list_item) {
            view.dispatch(toggleTask(view.state, $in.before(depth)))
            break
          }
        }
        return true
      },
      // Blocks are moved by their handle. What is dropped from elsewhere is not taken.
      dragstart: (_, event) => {
        event.preventDefault()
        return true
      },
      drop: (_, event) => {
        event.preventDefault()
        return true
      }
    }
  }
})
