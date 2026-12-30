import { type FC, type ReactNode, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Dialog, type DialogProps, TextField } from '@components/controls'
import type { Content } from '@ipc/types/content'
import type { Item } from '@ipc/types/item'
import { kindWords, useCreateItem } from '@records/item'
import { errorWords } from '@records/words'
import type { NewItemProps } from './new-item'

interface NewFormProps extends NewItemProps, Pick<DialogProps, 'about'> {
  readonly sign?: DialogProps['sign']
  readonly picture?: (title: string) => ReactNode
  /** What the item starts with. */
  readonly contentOf: () => Content
  /** What is asked after the name. */
  readonly children: ReactNode
}

/** What every new item is asked: its name, and what its kind can start with. */
export const NewForm: FC<NewFormProps> = ({
  workspaceId,
  projectId,
  kind,
  folder,
  picture,
  contentOf,
  children,
  onCreated,
  ...dialog
}) => {
  const [id] = useState(() => newId())
  const [typed, setTyped] = useState('')
  const create = useCreateItem()
  const { one } = kindWords[kind]
  const title = typed.trim()
  return (
    <Dialog
      {...dialog}
      title={folder ? `New ${one} in “${folder.name}”` : `New ${one}`}
      action={`Create ${one}`}
      picture={picture?.(title)}
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate(
          { workspaceId, projectId, id, folderId: folder?.id ?? null, details: { title, content: contentOf() } },
          { onSuccess: (item: Item) => onCreated(item) }
        )
      }
    >
      <TextField
        label="Name"
        value={typed}
        onChange={setTyped}
        validate={(typed) => (typed.trim() ? null : `Give the ${one} a name.`)}
        maxLength={120}
        autoFocus
      />
      {children}
    </Dialog>
  )
}
