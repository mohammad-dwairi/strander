import type { Command } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type FC, useLayoutEffect, useRef } from 'react'

import { Icon, IconButton, type IconName, Menu, MenuItem, MenuLine } from '@components/controls'
import { removeBlock } from '../commands'
import styles from '../editor.module.css'
import {
  addColumn,
  addRow,
  type CellPlace,
  chooseColumn,
  chosenIn,
  moveColumn,
  moveRow,
  removeColumn,
  removeRow
} from '../table'
import { focusText, scaleOf } from '../view'
import { ShowAs } from './show-as'

/** Whether the column of the cell is an option of a comparison that has a name. */
const isOption = ({ table, column }: CellPlace) =>
  table.attrs.look === 'comparison' && column > 0 && table.child(0).child(column).childCount > 0

interface OfTableProps {
  readonly view: EditorView
  readonly place: CellPlace
}

export const OfTable: FC<OfTableProps> = ({ view, place }) => {
  const corner = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = corner.current!
    const table = view.nodeDOM(place.at)
    if (!(table instanceof HTMLElement)) {
      return
    }
    const put = () => {
      const page = element.offsetParent
      if (!page) {
        return
      }
      const [box, around] = [table, page].map((one) => one.getBoundingClientRect())
      const scale = scaleOf(page)
      element.style.top = `${(box.top - around.top) / scale}px`
      element.style.left = `${(box.right - around.left) / scale}px`
    }
    put()
    // A chart that appears above the cells moves nothing else that would say so.
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(put)
    observer.observe(table)
    observer.observe(view.dom)
    return () => observer.disconnect()
  })

  const { table, row, column } = place
  const width = table.child(0).childCount
  const isTop = view.state.doc.nodeAt(place.at) === table && view.state.doc.resolve(place.at).depth === 0
  const run = (command: Command) => {
    command(view.state, view.dispatch)
  }
  const item = (name: string, icon: IconName, command: Command, isDanger?: boolean) => (
    <MenuItem isDanger={isDanger} key={name} icon={<Icon name={icon} />} name={name} onAction={() => run(command)} />
  )
  return (
    <div ref={corner} data-text-menu className={styles.corner}>
      <Menu
        label="Table"
        onOpenChange={(isOpen) => !isOpen && focusText(view)}
        trigger={<IconButton label="Table options" icon="more" />}
      >
        {isTop && <ShowAs place={place} run={run} />}
        {isOption(place) &&
          item(column === chosenIn(table) ? 'Take back this choice' : 'Choose this option', 'check', chooseColumn)}
        {(isTop || table.attrs.look) && <MenuLine />}
        {row > 0 && item('Add row above', 'up', addRow(0))}
        {item('Add row below', 'down', addRow(1))}
        {item('Add column before', 'left', addColumn(0))}
        {item('Add column after', 'right', addColumn(1))}
        <MenuLine />
        {row > 1 && item('Move row up', 'up', moveRow(-1))}
        {row > 0 && row < table.childCount - 1 && item('Move row down', 'down', moveRow(1))}
        {column > 0 && item('Move column left', 'left', moveColumn(-1))}
        {column < width - 1 && item('Move column right', 'right', moveColumn(1))}
        <MenuLine />
        {row > 0 && item('Delete row', 'trash', removeRow, true)}
        {width > 1 && item('Delete column', 'trash', removeColumn, true)}
        <MenuItem
          isDanger
          icon={<Icon name="trash" />}
          name="Delete table"
          onAction={() => view.dispatch(removeBlock(view.state, { at: place.at, node: table }))}
        />
      </Menu>
    </div>
  )
}
