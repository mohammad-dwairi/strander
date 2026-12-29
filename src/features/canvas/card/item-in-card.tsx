import type { FC } from 'react'

import type { ItemSummary } from '@ipc/types/item-summary'
import type { Writings } from '@records/item'
import styles from '../board/board.module.css'
import { ItemContent } from './item-content'
import { ItemWriting } from './item-writing'

export interface ItemInCardProps {
  /** Nothing when it is gone. */
  readonly item?: ItemSummary
  readonly place: {
    readonly workspaceId: string
    readonly projectId: string | null
  }
  readonly writings: Writings
  readonly isEditing: boolean
}

/** The item that a card shows, which is read or written there. */
export const ItemInCard: FC<ItemInCardProps> = ({ item, place, writings, isEditing }) => {
  if (!item) {
    return <p className={styles.gone}>What this card showed was deleted.</p>
  }
  const Shown = isEditing ? ItemWriting : ItemContent
  return <Shown place={{ ...place, id: item.id }} writings={writings} />
}
