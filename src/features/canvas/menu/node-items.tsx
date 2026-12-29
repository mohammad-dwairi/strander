import type { FC } from 'react'

import { Icon, MenuItem, Submenu } from '@components/controls'
import { align } from '@records/canvas'
import { alignments } from './arrange-items'
import type { BoardActions } from './board-actions'

interface NodeItemsProps {
  readonly on: BoardActions
  /** How many nodes are selected. */
  readonly count: number
}

/** How the selected nodes can stand to each other. */
export const NodeItems: FC<NodeItemsProps> = ({ on, count }) => {
  const { canvas, selected } = on
  return (
    <>
      {count > 1 && (
        <Submenu icon={<Icon name="align" />} name="Align">
          {alignments.map(({ id, name }) => (
            <MenuItem key={id} name={name} onAction={() => on.onChange(align(canvas, selected, id))} />
          ))}
        </Submenu>
      )}
      {count > 1 && on.onTidy && <MenuItem icon={<Icon name="tidy" />} name="Tidy up" onAction={on.onTidy} />}
      {count === 2 && <MenuItem icon={<Icon name="arrow" />} name="Connect" onAction={on.onConnect} />}
      <MenuItem icon={<Icon name="group" />} name="Group" keysOf="groupCards" onAction={on.onGroup} />
    </>
  )
}
