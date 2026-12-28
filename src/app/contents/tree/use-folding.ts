import { useState } from 'react'

import { SCRATCHES } from '@app/places'
import type { Folder } from '@ipc/types/folder'
import type { ItemKind } from '@ipc/types/item-kind'
import type { ItemSummary } from '@ipc/types/item-summary'
import { projectKinds } from '@records/item'

export interface FoldingOptions {
  readonly folders: readonly Folder[]
  /** What is in the folders. Only that of a project can be filtered. */
  readonly items: readonly ItemSummary[]
  readonly isOfProject: boolean
  /** The ids of the folders that are open while nothing is filtered. */
  readonly openRows: ReadonlySet<string>
  readonly onOpenRows: (ids: ReadonlySet<string>) => void
}

/** Which kind the contents show, and which folders are open meanwhile. */
export const useFolding = ({ folders, items, isOfProject, openRows, onOpenRows }: FoldingOptions) => {
  const [chosenKind, setKind] = useState<ItemKind>()
  // What is folded among the few that a filter leaves, which are all open at first.
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
  const kinds = projectKinds.filter((kind) => items.some((item) => item.kind === kind))
  const canFilter = isOfProject && kinds.length > 1
  const kind = canFilter && chosenKind && kinds.includes(chosenKind) ? chosenKind : undefined
  const folderIds = [...folders.map(({ id }) => id), SCRATCHES]
  const isOpen = (id: string) => (kind ? !folded.has(id) : openRows.has(id))
  const setOpen = (ids: ReadonlySet<string>) => {
    if (kind) {
      setFolded(new Set(folderIds.filter((id) => !ids.has(id))))
    }
    // The ids of folders that are gone are kept no longer.
    else {
      onOpenRows(new Set(folderIds.filter((id) => ids.has(id))))
    }
  }
  return {
    kind,
    /** The kinds that a person can choose from, once there are several. */
    kinds: canFilter ? kinds : [],
    showKind: (kind?: ItemKind) => {
      setKind(kind)
      setFolded(new Set())
    },
    folderIds,
    isOpen,
    setOpen,
    setOpenIn: (some: readonly string[], isOpening: boolean) => {
      const others = folderIds.filter((id) => isOpen(id) && !some.includes(id))
      setOpen(new Set(isOpening ? [...others, ...some] : others))
    },
    /** Lets nothing that is filtered hide an item, which is in a folder or at the top level. */
    uncover: (item: ItemSummary | undefined, isInFolder: boolean) => {
      if (item && kind && item.kind !== kind) {
        setKind(undefined)
      }
      if (isInFolder && kind) {
        setFolded(new Set())
      }
    }
  }
}

export type Folding = ReturnType<typeof useFolding>
