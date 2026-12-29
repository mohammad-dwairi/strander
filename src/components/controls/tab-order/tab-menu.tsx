import type { FC, ReactNode } from 'react'

import { Icon } from '../icon'
import { ContextMenu, MenuItem, MenuLine } from '../menu'

export interface TabMenuProps {
  readonly name: string
  readonly at: { readonly x: number; readonly y: number }
  /** What stands before the moves, and what stands after them. */
  readonly start: ReactNode
  readonly end: ReactNode
  readonly isFirst: boolean
  readonly isLast: boolean
  readonly onStep: (by: 1 | -1) => void
  readonly onClose: () => void
}

/** The menu of a tab, which moves it too. */
export const TabMenu: FC<TabMenuProps> = ({ name, at, start, end, isFirst, isLast, onStep, onClose }) => (
  <ContextMenu label={`Actions for ${name}`} at={at} onClose={onClose}>
    {start}
    <MenuItem
      icon={<Icon name="left" />}
      name="Move left"
      keysOf="moveLeft"
      isDisabled={isFirst}
      onAction={() => onStep(-1)}
    />
    <MenuItem
      icon={<Icon name="right" />}
      name="Move right"
      keysOf="moveRight"
      isDisabled={isLast}
      onAction={() => onStep(1)}
    />
    <MenuLine />
    {end}
  </ContextMenu>
)
