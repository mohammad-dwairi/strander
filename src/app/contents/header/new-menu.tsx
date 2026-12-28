import type { FC } from 'react'

import { Icon, IconButton, Menu, MenuItem, MenuLine, MenuSection } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import type { Workspace } from '@ipc/types/workspace'
import type { Listed } from '../lists/lists'
import type { ContentsActions } from '../menu/contents-actions'
import { newItems, newScratch } from '../menu/new-items'

export interface NewMenuProps {
  readonly workspace: Workspace
  /** The name of the open project, or nothing in the workspace itself. */
  readonly projectName?: string
  readonly folders?: readonly Folder[]
  /** What cannot be created now, because the list it goes into is not read. */
  readonly blocked: readonly Listed[]
  readonly on: ContentsActions
  /** Whether it is open, which a key opens too. */
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** Asks for an announcement on the home page of what is open. */
  readonly onAnnounce: () => void
  /** Asks for a reminder. */
  readonly onRemind: () => void
}

/** All that can be created in what is open, and below it what is always in Personal. */
export const NewMenu: FC<NewMenuProps> = ({
  workspace,
  projectName,
  isOpen,
  onOpenChange,
  onAnnounce,
  onRemind,
  ...place
}) => {
  const ofPersonal = (
    <>
      {newScratch(place)}
      <MenuItem icon={<Icon name="clock" />} name="New reminder" onAction={onRemind} />
    </>
  )
  // Nobody else sees Personal itself, so there is nobody to announce something to.
  const isPersonalItself = workspace.isPersonal && projectName === undefined
  return (
    <Menu
      label="New"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      trigger={<IconButton icon="plus" label="New" keysOf="new" />}
    >
      {isPersonalItself ? (
        <>
          {newItems(place, true)}
          <MenuLine />
          {ofPersonal}
        </>
      ) : (
        <>
          <MenuSection title={`In ${projectName ?? workspace.name}`}>
            {newItems(place, true)}
            <MenuItem icon={<Icon name="announcement" />} name="New announcement" onAction={onAnnounce} />
          </MenuSection>
          <MenuLine />
          <MenuSection title="In Personal">{ofPersonal}</MenuSection>
        </>
      )}
    </Menu>
  )
}
