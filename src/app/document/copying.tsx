import type { FC } from 'react'

import { CopyView } from '@features/copies'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem, type Writings } from '@records/item'
import { useOpenWriting } from '@records/saving'

export interface CopyingProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  readonly onClose: () => void
}

/** A copy for others of the open document, as it is typed by now. */
export const Copying: FC<CopyingProps> = ({ place, writings, onClose }) => {
  const { data } = useItem(place)
  const writing = useOpenWriting(writings, place.id)
  const { title, content } = writing?.draft ?? data?.details ?? {}
  if (content?.kind !== 'document') {
    return null
  }
  return <CopyView title={title!.trim() || writing?.saved.title || 'No name'} text={content.text} onClose={onClose} />
}
