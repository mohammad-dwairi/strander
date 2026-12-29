import type { FC } from 'react'

import { ContextMenu } from '@components/controls'
import type { Point } from '@records/canvas'
import type { Spot } from '../board'
import { AddItems } from './add-items'
import type { BoardActions } from './board-actions'
import { MenuOfBoard } from './menu-of-board'
import { MenuOfSelection } from './menu-of-selection'

export interface BoardMenuProps {
  readonly at: Point
  readonly spot: Spot
  readonly on: BoardActions
  readonly onClose: () => void
}

/** The menu of what is selected, or of the board itself, or what a line leads to that was let go over nothing. */
export const BoardMenu: FC<BoardMenuProps> = ({ at, spot, on, onClose }) => {
  if (spot.line) {
    return (
      <ContextMenu label="Connect to" at={at} onClose={onClose}>
        <AddItems spot={spot} on={on} />
      </ContextMenu>
    )
  }
  return on.selected.size === 0 ? (
    <MenuOfBoard at={at} spot={spot} on={on} onClose={onClose} />
  ) : (
    <MenuOfSelection at={at} on={on} onClose={onClose} />
  )
}
