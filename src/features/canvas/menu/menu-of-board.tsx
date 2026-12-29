import type { FC } from 'react'

import { ContextMenu, Icon, MenuItem, MenuLine } from '@components/controls'
import { AddItems } from './add-items'
import type { BoardMenuProps } from './board-menu'

/** The menu of the board itself, where nothing is selected. */
export const MenuOfBoard: FC<BoardMenuProps> = ({ at, spot, on, onClose }) => (
  <ContextMenu label="Board" at={at} onClose={onClose}>
    <AddItems spot={spot} on={on} />
    <MenuItem icon={<Icon name="group" />} name="Add a group" onAction={() => on.onNewGroup(spot)} />
    <MenuItem icon={<Icon name="card" />} name="Diagram from text…" onAction={on.onDescribe} />
    <MenuLine />
    <MenuItem
      icon={<Icon name="undo" />}
      name="Undo"
      fixedKeys="⌘Z"
      isDisabled={!on.onUndo}
      onAction={() => on.onUndo?.()}
    />
    <MenuItem
      icon={<Icon name="redo" />}
      name="Redo"
      fixedKeys="⇧⌘Z"
      isDisabled={!on.onRedo}
      onAction={() => on.onRedo?.()}
    />
    <MenuLine />
    <MenuItem icon={<Icon name="tidy" />} name="Tidy up" isDisabled={!on.onTidy} onAction={() => on.onTidy?.()} />
    <MenuItem icon={<Icon name="fit" />} name="Zoom to fit" keysOf="zoomToFit" onAction={on.onShowAll} />
    <MenuItem
      icon={<Icon name="dots" />}
      name="Dots in the background"
      keysOf="dots"
      isCurrent={on.canvas.background === 'dots'}
      onAction={on.onDots}
    />
  </ContextMenu>
)
