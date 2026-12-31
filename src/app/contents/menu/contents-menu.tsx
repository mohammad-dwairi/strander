import type { FC, ReactNode } from 'react'

import { ContextMenu, Icon, MenuItem, MenuLine, Submenu } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import { folderToMove, itemToMove, type Movable } from '@records/folder'
import { KindIcon, kindWords } from '@records/item'
import type { Listed } from '../lists'
import type { ContentsActions } from './contents-actions'
import type { MenuTarget } from './menu-target'
import { newItems, newScratch } from './new-items'

export interface ContentsMenuProps {
  readonly target: MenuTarget
  /** Whether it has only what can be created in the folder. */
  readonly isNew?: boolean
  readonly at: { readonly x: number; readonly y: number }
  readonly folders?: readonly Folder[]
  readonly blocked: readonly Listed[]
  readonly isInProject: boolean
  readonly on: ContentsActions
  /** Opens or folds a folder and all in it, or everything without an id. Nothing where there is none. */
  readonly onFold?: (isOpen: boolean) => void
  readonly onClose: () => void
}

/** The menu of a row, or of the contents as a whole: beside the pointer, or below the row's button. */
export const ContentsMenu: FC<ContentsMenuProps> = ({ target, isNew = false, at, onFold, onClose, ...place }) => {
  const { folders, on } = place
  const create = (folder?: Folder) => (
    <Submenu icon={<Icon name="plus" />} name="New">
      {newItems({ ...place, folder })}
    </Submenu>
  )
  const moveTo = (what: Movable) => (
    <MenuItem icon={<Icon name="move" />} name="Move to…" onAction={() => on.onTask({ do: 'move', what })} />
  )
  const sort = (id: string | null) => (
    <MenuItem icon={<Icon name="sort" />} name="Sort by name" isDisabled={!folders} onAction={() => on.onSort(id)} />
  )
  const fold = (
    <>
      <MenuItem icon={<Icon name="expand" />} name="Expand all" isDisabled={!onFold} onAction={() => onFold?.(true)} />
      <MenuItem
        icon={<Icon name="collapse" />}
        name="Collapse all"
        isDisabled={!onFold}
        onAction={() => onFold?.(false)}
      />
    </>
  )
  const menu = (label: string, children: ReactNode) => (
    <ContextMenu label={label} at={at} onClose={onClose}>
      {children}
    </ContextMenu>
  )

  if (target === 'all') {
    return menu(
      'Contents',
      <>
        {create()}
        <MenuLine />
        {sort(null)}
        <MenuLine />
        {fold}
      </>
    )
  }
  if (target === 'scratches') {
    return menu(kindWords.scratch.many, newScratch(place))
  }
  if ('folder' in target) {
    const { folder } = target
    const { id, name } = folder
    if (isNew) {
      return menu(`New in ${name}`, newItems({ ...place, folder }, true))
    }
    return menu(
      `Actions for ${name}`,
      <>
        {create(folder)}
        <MenuLine />
        <MenuItem
          icon={<Icon name="pencil" />}
          name="Rename…"
          keysOf="rename"
          onAction={() => on.onTask({ do: 'rename', id })}
        />
        {moveTo(folderToMove(folder))}
        {sort(id)}
        <MenuLine />
        {fold}
        <MenuLine />
        <MenuItem
          isDanger
          icon={<Icon name="trash" />}
          name="Delete…"
          keysOf="delete"
          onAction={() => on.onTask({ do: 'delete', id })}
        />
      </>
    )
  }
  const { item } = target
  const isScratch = item.kind === 'scratch'
  return menu(
    `Actions for ${item.title}`,
    <>
      <MenuItem icon={<KindIcon kind={item.kind} />} name="Open" onAction={() => on.onOpen(item.id)} />
      <MenuItem
        icon={<Icon name="split" />}
        name="Open on the other side"
        keysOf="openBeside"
        onAction={() => on.onItem('openBeside', item)}
      />
      {item.kind === 'document' && (
        <MenuItem
          icon={<Icon name="present" />}
          name="Present"
          keysOf="present"
          onAction={() => on.onItem('present', item)}
        />
      )}
      {isScratch ? newScratch(place) : create(folders?.find(({ id }) => id === item.folderId))}
      <MenuLine />
      <MenuItem
        icon={<Icon name="pencil" />}
        name="Rename…"
        keysOf="rename"
        onAction={() => on.onItem('rename', item)}
      />
      <MenuItem
        icon={<Icon name="copy" />}
        name="Duplicate"
        keysOf="duplicate"
        onAction={() => on.onItem('copy', item)}
      />
      {!isScratch && moveTo(itemToMove(item))}
      {on.pinsOf(item.id)}
      <MenuLine />
      <MenuItem
        isDanger
        icon={<Icon name="trash" />}
        name="Delete…"
        keysOf="delete"
        onAction={() => on.onItem('delete', item)}
      />
    </>
  )
}
