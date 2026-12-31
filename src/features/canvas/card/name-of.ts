import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ItemSummary } from '@ipc/types/item-summary'
import { shapeName } from '@records/canvas'
import { kindWords } from '@records/item'

/** What a node is called where it is not seen. */
export const nameOf = (node: CanvasNode, item?: ItemSummary) => {
  switch (node.type) {
    case 'text': {
      const [line] = node.text.split('\n', 1)
      return line ? `Card: ${line.slice(0, 80)}` : 'Empty card'
    }
    case 'page': {
      const [line] = node.text.split('\n', 1)
      const words = line.replace(/^#+\s+/, '')
      return words ? `Sheet: ${words.slice(0, 80)}` : 'Empty sheet'
    }
    case 'item': {
      if (!item) {
        return 'Item that is gone'
      }
      const { one } = kindWords[item.kind]
      return `${one[0].toUpperCase()}${one.slice(1)}: ${item.title}`
    }
    case 'group':
      return node.label ? `Group: ${node.label}` : 'Group'
    case 'shape': {
      const kind = shapeName(node.shape)
      return node.name ? `${kind}: ${node.name.slice(0, 80)}` : kind
    }
  }
}
