import type { FC } from 'react'

import type { Folder } from '@ipc/types/folder'
import type { Item } from '@ipc/types/item'
import type { TourCode } from '@ipc/types/tour-code'
import { NewCanvas } from './new-canvas'
import { NewDocument } from './new-document'
import { NewTour } from './new-tour'

export interface NewItemProps {
  readonly workspaceId: string
  /** Nothing for the workspace itself. */
  readonly projectId: string | null
  /** A page is written elsewhere, so it comes from a file. A scratch has no name to ask for. */
  readonly kind: 'document' | 'canvas' | 'tour'
  /** The code that the first step of a new tour is about, where it begins with some. */
  readonly code?: TourCode
  /** The folder it goes into, or nothing for the top level. */
  readonly folder?: Folder
  readonly onCreated: (item: Item) => void
  readonly onClose: () => void
}

/** Asks for the name of a new item, and what it starts with. What it says is written in its place. */
export const NewItem: FC<NewItemProps> = (props) => {
  const Asked = { document: NewDocument, canvas: NewCanvas, tour: NewTour }[props.kind]
  return <Asked {...props} />
}
