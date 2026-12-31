import type { FC } from 'react'

import { ContextMenu, Icon, MenuItem, MenuLine } from '@components/controls'
import { NewCodeItems, type TreeMenu } from '@features/code'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { nameOf } from '@records/codebase'
import { entryAt } from '@records/linked-folder'
import { OpenItems } from '../file'
import type { EntryActions } from './folder-panel'

interface EntryMenuProps extends TreeMenu {
  readonly place: LinkedFoldersOfProject
  readonly on: EntryActions
  /** Whether there is something to paste. */
  readonly canPaste: boolean
  /** The name of the linked folder that the row stands for, or nothing for what is in one. */
  readonly rootName?: string
}

/** What can be done with the files and folders that are selected, or with a whole linked folder. */
export const EntryMenu: FC<EntryMenuProps> = ({
  place,
  path,
  at,
  folder,
  targets = [],
  rootName,
  canPaste,
  on,
  onClose
}) => {
  const isOne = targets.length === 1
  const file = isOne && !targets[0].isFolder ? entryAt(targets[0].path) : undefined
  return (
    <ContextMenu label={`Actions for ${rootName ?? nameOf(path)}`} at={at} onClose={onClose}>
      {file && (
        <>
          <OpenItems
            folder={{ ...place, id: file.folderId }}
            path={file.path}
            onOpen={(app) => on.onOpenIn(targets[0].path, app)}
          />
          <MenuLine />
        </>
      )}
      <NewCodeItems folder={folder} onCreate={on.onCreate} />
      <MenuLine />
      {rootName === undefined && (
        <MenuItem icon={<Icon name="copy" />} name="Copy" fixedKeys="⌘C" onAction={() => on.onCopy(targets)} />
      )}
      <MenuItem
        icon={<Icon name="paste" />}
        name="Paste"
        fixedKeys="⌘V"
        isDisabled={!canPaste}
        onAction={() => on.onPaste(folder)}
      />
      {rootName === undefined && (
        <>
          <MenuItem icon={<Icon name="move" />} name="Move to…" onAction={() => on.onMoveTo(targets)} />
          {isOne && (
            <MenuItem
              icon={<Icon name="pencil" />}
              name="Rename…"
              keysOf="rename"
              onAction={() => on.onRename(targets[0])}
            />
          )}
        </>
      )}
      <MenuLine />
      {rootName === undefined ? (
        <MenuItem
          isDanger
          icon={<Icon name="trash" />}
          name={isOne ? 'Delete…' : `Delete ${targets.length} items…`}
          keysOf="delete"
          onAction={() => on.onDelete(targets)}
        />
      ) : (
        <MenuItem icon={<Icon name="link-off" />} name={`Unlink “${rootName}”…`} onAction={() => on.onUnlink(path)} />
      )}
    </ContextMenu>
  )
}
