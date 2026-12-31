import { type FC, useState } from 'react'

import { Dialog } from '@components/controls'
import { FolderTree } from '@features/code'
import type { LinkedFolder } from '@ipc/types/linked-folder'
import type { LinkedFoldersOfProject } from '@ipc/types/linked-folders-of-project'
import { nameOf } from '@records/codebase'
import { canMoveInto, entryAt, type EntryOnMac, linkedName, treePathOf, useLinkedEntries } from '@records/linked-folder'

export interface MoveEntriesProps {
  readonly place: LinkedFoldersOfProject
  readonly linked: readonly LinkedFolder[]
  readonly entries: readonly EntryOnMac[]
  readonly onMove: (into: EntryOnMac) => void
  readonly onClose: () => void
}

/** Lets the person choose the folder that files and folders go into, in any of the linked ones. */
export const MoveEntries: FC<MoveEntriesProps> = ({ place, linked, entries, onMove, onClose }) => {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(linked.map(({ id }) => id)))
  const [chosen, setChosen] = useState<string>()
  const [isMissed, setMissed] = useState(false)
  const { folders } = useLinkedEntries(place, linked, open)
  return (
    <Dialog
      title={entries.length === 1 ? `Move “${nameOf(entries[0].path)}” to` : `Move ${entries.length} items to`}
      action="Move"
      problem={isMissed && chosen === undefined ? 'Choose the folder first.' : undefined}
      onSubmit={() => (chosen === undefined ? setMissed(true) : onMove(entryAt(chosen)))}
      onClose={onClose}
    >
      <FolderTree
        label="Folders"
        folders={folders}
        titles={new Map(linked.map((folder) => [treePathOf({ folderId: folder.id, path: '' }), linkedName(folder)]))}
        open={open}
        onOpenFolders={setOpen}
        chosen={chosen}
        onChoose={setChosen}
        isRefused={(path) => !canMoveInto(entries, entryAt(path))}
      />
    </Dialog>
  )
}
