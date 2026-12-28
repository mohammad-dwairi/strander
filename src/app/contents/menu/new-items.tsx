import type { ReactNode } from 'react'

import { Icon, MenuItem } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import type { ItemKind } from '@ipc/types/item-kind'
import { KindIcon, newWords } from '@records/item'
import type { Listed } from '../lists/lists'
import type { ContentsActions } from './contents-actions'

interface CreateItemsProps {
  readonly folder?: Folder
  readonly folders?: readonly Folder[]
  readonly blocked: readonly Listed[]
  readonly on: ContentsActions
}

const newItem = (kind: ItemKind, name: string, { blocked, on, folder }: CreateItemsProps) => (
  <MenuItem
    icon={<KindIcon kind={kind} />}
    name={name}
    isDisabled={blocked.includes(kind)}
    onAction={() => on.onCreate(kind, folder)}
  />
)

/** What can be created there, as items of a menu. `isWhole` gives each its whole name: "New document", and not "Document". */
export const newItems = (props: CreateItemsProps, isWhole = false): ReactNode => {
  const { folder, folders, on } = props
  const name = (one: string) => (isWhole ? `New ${one}` : one[0].toUpperCase() + one.slice(1))
  return (
    <>
      {newItem('plan', name(newWords('plan')), props)}
      {newItem('document', name(newWords('document')), props)}
      {newItem('canvas', name(newWords('canvas')), props)}
      {newItem('page', name(newWords('page')), props)}
      <MenuItem
        icon={<Icon name="folder-plus" />}
        name={name('folder')}
        isDisabled={!folders}
        onAction={() => on.onTask({ do: 'create', parentId: folder?.id })}
      />
    </>
  )
}

/** A new scratch goes to the others in Personal, whatever is open. */
export const newScratch = (props: CreateItemsProps) =>
  newItem('scratch', 'New scratch', { ...props, folder: undefined })
