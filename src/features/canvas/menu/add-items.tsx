import type { FC } from 'react'

import { Icon, MenuItem, Submenu } from '@components/controls'
import type { Spot } from '../board'
import type { BoardActions } from './board-actions'
import { shapeItems } from './shape-items'

export interface AddItemsProps {
  readonly spot: Spot
  readonly on: BoardActions
}

/** What can be put on a board, at a spot of it. */
export const AddItems: FC<AddItemsProps> = ({ spot, on }) => (
  <>
    <MenuItem icon={<Icon name="card" />} name="Add a card" onAction={() => on.onWrite(spot)} />
    <MenuItem icon={<Icon name="sheet" />} name="Add a sheet" onAction={() => on.onNewPage(spot)} />
    <MenuItem icon={<Icon name="document" />} name="Add an item…" onAction={() => on.onPick(spot)} />
    <Submenu icon={<Icon name="shape" />} name="Add a shape">
      {shapeItems((shape) => on.onShape(shape, spot))}
    </Submenu>
  </>
)
