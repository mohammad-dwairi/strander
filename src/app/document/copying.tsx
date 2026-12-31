import type { FC } from 'react'

import { CopyView } from '@features/copies'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Writings } from '@records/item'
import { useAsTyped } from './use-as-typed'

export interface CopyingProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  readonly onClose: () => void
}

/** A copy for others of the open document, as it is typed by now. */
export const Copying: FC<CopyingProps> = ({ place, writings, onClose }) => {
  const { title, content } = useAsTyped(place, writings)
  if (content?.kind !== 'document') {
    return null
  }
  return <CopyView title={title} text={content.text} onClose={onClose} />
}
