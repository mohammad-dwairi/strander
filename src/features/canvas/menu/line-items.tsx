import type { FC } from 'react'

import { Icon, MenuItem, Submenu } from '@components/controls'
import { directions } from './arrange-items'
import type { BoardActions } from './board-actions'
import { relationItems } from './relation-items'

interface LineItemsProps {
  readonly on: BoardActions
  /** The one that is selected, when there is no other. */
  readonly only?: string
}

/** What lines can be, when they alone are selected. */
export const LineItems: FC<LineItemsProps> = ({ on, only }) => {
  const relations = relationItems(on)
  return (
    <>
      {relations && (
        <Submenu icon={<Icon name="uml" />} name="Relation">
          {relations}
        </Submenu>
      )}
      <Submenu icon={<Icon name="arrow" />} name="Line direction">
        {directions(on)}
      </Submenu>
      {relations && only && (
        <>
          <MenuItem icon={<Icon name="pencil" />} name="Edit label at start" onAction={() => on.onEdit(only, 'from')} />
          <MenuItem icon={<Icon name="pencil" />} name="Edit label at end" onAction={() => on.onEdit(only, 'to')} />
        </>
      )}
    </>
  )
}
