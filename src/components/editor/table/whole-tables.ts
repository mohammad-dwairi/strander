import type { Node } from 'prosemirror-model'
import { Plugin } from 'prosemirror-state'

import type { TableLook } from '@components/markdown'
import { nodes } from '../schema'
import { rowsOf, tableOf } from './cells'

const isWhole = (table: Node) => {
  const width = table.child(0).childCount
  return table.children.every(
    (row, at) => row.childCount === width && row.children.every(({ attrs }) => attrs.isHead === (at === 0))
  )
}

/** Keeps every table one of rows of the same width, whatever was cut out of it. */
export const wholeTables = new Plugin({
  appendTransaction: (changes, _, { doc, tr }) => {
    if (!changes.some(({ docChanged }) => docChanged)) {
      return null
    }
    const broken: { node: Node; at: number }[] = []
    doc.descendants((node, at) => {
      if (node.type === nodes.table && !isWhole(node)) {
        broken.push({ node, at })
      }
      return !node.isTextblock
    })
    if (broken.length === 0) {
      return null
    }
    for (const { node, at } of broken.toReversed()) {
      const look = node.attrs.look as TableLook | null
      tr.replaceWith(at, at + node.nodeSize, tableOf(rowsOf(node), look))
    }
    return tr
  }
})
