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
  readonly isInProject: boolean
  readonly on: ContentsActions
  /** Whether it is open, which a key opens too. */
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** Asks for a pinned note on the home page of what is open. */
  readonly onPinNote: () => void
  /** Asks for a tracker, for a folder of code and for any other folder. Only a project has these. */
  readonly onTrack: () => void
  readonly onLinkCode: () => void
  readonly onLinkFolder: () => void
  /** Asks for a reminder. */
  readonly onRemind: () => void
}

/** All that can be created in what is open, and below it what is always in Home. */
export const NewMenu: FC<NewMenuProps> = ({
  workspace,
  projectName,
  isOpen,
  onOpenChange,
  onPinNote,
  onTrack,
  onLinkCode,
  onLinkFolder,
  onRemind,
  ...place
}) => {
  const ofPersonal = (
    <>
      {newScratch(place)}
      <MenuItem icon={<Icon name="bell" />} name="Reminder" about="Comes on the day you choose" onAction={onRemind} />
    </>
  )
  const tracker = projectName !== undefined && (
    <MenuItem icon={<TrackerIcon />} name="Tracker" about="Tickets on a board" onAction={onTrack} />
  )
  const ofMac = projectName !== undefined && (
    <>
      <MenuLine />
      <MenuSection title="Linked from this Mac">
        <MenuItem
          icon={<Icon name="code" />}
          name="Codebase…"
          about="What you build, with its Git"
          onAction={onLinkCode}
        />
        <MenuItem
          icon={<Icon name="mac" />}
          name="Linked folder…"
          about="Your normal folders, in Strander"
          onAction={onLinkFolder}
        />
      </MenuSection>
    </>
  )
  const note = (
    <MenuItem
      icon={<Icon name="note" />}
      name="Pinned note"
      about="Stays at the top of the page"
      onAction={onPinNote}
    />
  )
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
          {note}
          <MenuLine />
          {ofPersonal}
        </>
      ) : (
        <>
          <MenuSection title={`In ${projectName ?? workspace.name}`}>
            {newItems(place, true, tracker)}
            {note}
          </MenuSection>
          {ofMac}
          <MenuLine />
          <MenuSection title="In Home, only for you">{ofPersonal}</MenuSection>
        </>
      )}
    </Menu>
  )
}
