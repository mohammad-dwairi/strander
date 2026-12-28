import type { Node } from 'prosemirror-model'
import type { ReactNode } from 'react'

import { drawTable, isDrawn, markdownStyles as markdown, type TableLook } from '@components/markdown'
import styles from '../editor.module.css'
import { type DrawIn, DrawnBlock } from '../node-views'
import { wordsOf } from './cells'

/** What is drawn in the place of a table. */
export interface DrawnTable {
  readonly table: ReactNode
}

/**
 * A table, whose cells are written where they are read. One that is shown as something else, such as a chart, is drawn as
 * that, and has its cells below it while the cursor is in them.
 */
export class TableView extends DrawnBlock<DrawnTable> {
  private readonly box = document.createElement('div')

  constructor(node: Node, draw: DrawIn<DrawnTable>, enter: () => void) {
    super(node, document.createElement('tbody'), draw, enter)
    this.dom.className = styles.table
    this.box.className = markdown.table
    this.place.className = styles.chart
    const table = document.createElement('table')
    table.append(this.contentDOM)
    this.box.append(table)
    this.dom.append(this.place, this.box)
    this.show()
  }

  protected drawn() {
    const look = this.node.attrs.look as TableLook | null
    this.box.toggleAttribute('data-comparison', look === 'comparison')
    const table = isDrawn(look) ? drawTable(look, wordsOf(this.node)) : undefined
    return table && { table }
  }
}
