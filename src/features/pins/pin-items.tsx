import type { FC } from 'react'

import { Icon, MenuItem } from '@components/controls'
import type { PinPage } from '@ipc/types/pin-page'

export interface PinItemsProps {
  /** The name of the workspace, whose page it can be on. */
  readonly workspaceName: string
  /** The home pages that it can be on: what is in no project can be on that of the workspace alone. */
  readonly pages: readonly PinPage[]
  readonly isPinned: (page: PinPage) => boolean
  readonly onPin: (page: PinPage, isPinned: boolean) => void
}

/** What the menu of an item or of a tracker offers to pin it, one for each home page. */
export const PinItems: FC<PinItemsProps> = ({ workspaceName, pages, isPinned, onPin }) =>
  pages.map((page) => {
    const name = page === 'home' ? workspaceName : 'the project’s home'
    return (
      <MenuItem
        key={page}
        icon={<Icon name={isPinned(page) ? 'pin-off' : 'pin'} />}
        name={isPinned(page) ? `Unpin from ${name}` : `Pin to ${name}`}
        onAction={() => onPin(page, !isPinned(page))}
      />
    )
  })
