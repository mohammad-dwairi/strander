import type { FC, ReactNode } from 'react'

import { IconButton } from '../button'
import { Menu } from './menu'

interface MoreMenuProps {
  readonly children: ReactNode
}

/** What is done seldom with what is on screen, behind one quiet button. */
export const MoreMenu: FC<MoreMenuProps> = ({ children }) => (
  <Menu label="More" trigger={<IconButton icon="more" label="More" />}>
    {children}
  </Menu>
)
