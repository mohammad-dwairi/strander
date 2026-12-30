import type { FC } from 'react'

import { ContextMenu, Icon, MenuItem, MenuLine, Submenu } from '@components/controls'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { BoardMenuProps } from './board-menu'
import { colourItems, paperItems } from './colour-items'
import { LineItems } from './line-items'
import { NodeItems } from './node-items'
import { kindItems } from './shape-items'

/** What it is called to write in the one that is selected, a node or, without one, a line. */
const editWords = (node?: CanvasNode) => {
  if (!node) {
    return 'Edit label'
  }
  return node.type === 'group' ? 'Rename' : 'Edit'
}

/** The menu of what is selected on a board. */
export const MenuOfSelection: FC<Omit<BoardMenuProps, 'spot'>> = ({ at, on, onClose }) => {
  const { canvas, selected } = on
  const nodes = canvas.nodes.filter(({ id }) => selected.has(id))
  const [only] = selected.size === 1 ? selected : []
  const item = nodes.length === 1 ? on.itemOf(nodes[0]) : undefined
  const kinds = kindItems(on)
  const papers = paperItems(on)
  return (
    <ContextMenu label="Selection" at={at} onClose={onClose}>
      {item && <MenuItem icon={<Icon name="open" />} name="Open" onAction={() => on.onOpen(item.id)} />}
      {only && on.canEdit(only) && (
        <MenuItem
          icon={<Icon name="pencil" />}
          name={editWords(nodes[0])}
          fixedKeys="↩"
          onAction={() => on.onEdit(only)}
        />
      )}
      {only && papers && <MenuItem icon={<Icon name="present" />} name="Present" onAction={() => on.onPresent(only)} />}
      <Submenu icon={<Icon name="palette" />} name="Color">
        {colourItems(on)}
      </Submenu>
      {papers && (
        <Submenu icon={<Icon name="paper" />} name="Paper">
          {papers}
        </Submenu>
      )}
      {kinds && (
        <Submenu icon={<Icon name="shape" />} name="Shape">
          {kinds}
        </Submenu>
      )}
      {nodes.length === 0 ? <LineItems on={on} only={only} /> : <NodeItems on={on} count={nodes.length} />}
      <MenuLine />
      <MenuItem
        icon={<Icon name="fit" />}
        name="Zoom to selection"
        keysOf="zoomToSelection"
        onAction={on.onShowSelected}
      />
      {nodes.length > 0 && (
        <MenuItem icon={<Icon name="copy" />} name="Duplicate" keysOf="duplicateCards" onAction={on.onDuplicate} />
      )}
      <MenuLine />
      <MenuItem isDanger icon={<Icon name="trash" />} name="Remove" fixedKeys="⌫" onAction={on.onRemove} />
    </ContextMenu>
  )
}
