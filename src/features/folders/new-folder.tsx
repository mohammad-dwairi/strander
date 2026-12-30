import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog } from '@components/controls'
import type { Folder } from '@ipc/types/folder'
import type { ItemsOfPlace } from '@ipc/types/items-of-place'
import { useCreateFolder } from '@records/folder'
import { errorWords } from '@records/words'
import { NameField } from './name-field'

export interface NewFolderProps {
  readonly place: ItemsOfPlace
  /** The folder it goes into, or nothing for the top level. */
  readonly parent?: Folder
  readonly onCreated: (folder: Folder) => void
  readonly onClose: () => void
}

export const NewFolder: FC<NewFolderProps> = ({ place, parent, onCreated, onClose }) => {
  const [id] = useState(() => newId())
  const [name, setName] = useState('')
  const create = useCreateFolder()
  return (
    <Dialog
      title={parent ? `New folder in “${parent.name}”` : 'New folder'}
      sign={{ icon: 'folder', of: 'folder' }}
      about="Keeps things together in Contents."
      action="Create folder"
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate({ ...place, id, parentId: parent?.id ?? null, name: name.trim() }, { onSuccess: onCreated })
      }
      onClose={onClose}
    >
      <NameField value={name} onChange={setName} />
    </Dialog>
  )
}
