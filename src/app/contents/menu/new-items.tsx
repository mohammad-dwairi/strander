import type { ReactNode } from 'react'

import { Icon, MenuItem } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import type { ItemKind } from '@ipc/types/item-kind'
import { KindIcon, newWords } from '@records/item'
import type { Listed } from '../lists'
import type { ContentsActions } from './contents-actions'

interface CreateItemsProps {
  readonly folder?: Folder
  readonly folders?: readonly Folder[]
  readonly blocked: readonly Listed[]
  /** Whether it is a project, which alone has tours. */
  readonly isInProject: boolean
  readonly on: ContentsActions
}

const capital = (words: string) => words[0].toUpperCase() + words.slice(1)

/** What each is, for the menu that has all that can be created. */
const kindAbout: Record<ItemKind, string> = {
  document: 'Text, tables, and diagrams',
  canvas: 'Cards, shapes, and lines',
  page: 'Shown as it is',
  tour: 'Leads through code, step by step',
  scratch: 'A quick note'
}

const newItem = (kind: ItemKind, { blocked, on, folder }: CreateItemsProps, isTold: boolean) => (
  <MenuItem
    icon={<KindIcon kind={kind} />}
    name={capital(newWords(kind))}
    about={isTold ? kindAbout[kind] : undefined}
    isDisabled={blocked.includes(kind)}
    onAction={() => on.onCreate(kind, folder)}
  />
)

/** What can be created there, as items of a menu. `isTold` says of each what it is, and `more` stands before the folder. */
export const newItems = (props: CreateItemsProps, isTold = false, more?: ReactNode): ReactNode => {
  const { folder, folders, isInProject, on } = props
  return (
    <>
      {newItem('document', props, isTold)}
      {newItem('canvas', props, isTold)}
      {isInProject && newItem('tour', props, isTold)}
      {more}
      {newItem('page', props, isTold)}
      <MenuItem
        icon={<Icon name="folder-plus" />}
        name="Folder"
        about={isTold ? 'Keeps things together' : undefined}
        isDisabled={!folders}
        onAction={() => on.onTask({ do: 'create', parentId: folder?.id })}
      />
    </>
  )
}

/** A new scratch goes to the others in Personal, whatever is open. */
export const newScratch = (props: CreateItemsProps) => newItem('scratch', { ...props, folder: undefined }, true)
