import type { FC } from 'react'

import { Icon, IconButton, Menu, MenuItem, MenuLine, MenuSection } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import type { Workspace } from '@ipc/types/workspace'
import { TrackerIcon } from '@records/tracker'
import type { Listed } from '../lists'
import { type ContentsActions, newItems, newScratch } from '../menu'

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
  /** Asks for a tracker, and for a folder of code. Only a project has these. */
  readonly onTrack: () => void
  readonly onLinkCode: () => void
  /** Asks for a reminder. */
  readonly onRemind: () => void
}

/** All that can be created in what is open, and below it what is always in Home. */
export const NewMenu: FC<NewMenuProps> = ({
  workspace,
  projectName,
  isOpen,
  onOpenChange,
  onAnnounce,
  onTrack,
  onLinkCode,
  onRemind,
  ...place
}) => {
  const ofPersonal = (
    <>
      {newScratch(place)}
      <MenuItem icon={<Icon name="bell" />} name="Reminder" about="Comes on the day you choose" onAction={onRemind} />
    </>
  )
  const ofProject = projectName !== undefined && (
    <>
      <MenuItem icon={<TrackerIcon />} name="Tracker" about="Tickets on a board" onAction={onTrack} />
      <MenuItem
        icon={<Icon name="code" />}
        name="Codebase…"
        about="A folder of code on this Mac"
        onAction={onLinkCode}
      />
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
            {newItems(place, true, ofProject)}
            <MenuItem
              icon={<Icon name="announcement" />}
              name="Announcement"
              about="Stays at the top of the page"
              onAction={onAnnounce}
            />
          </MenuSection>
          <MenuLine />
          <MenuSection title="In Home, only for you">{ofPersonal}</MenuSection>
        </>
      )}
    </Menu>
  )
}
