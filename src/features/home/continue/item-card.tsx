import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { RecentItem } from '@ipc/types/recent-item'
import { KindIcon } from '@records/item'
import { KindPicture } from '../cards'
import cards from '../cards/cards.module.css'
import { Beginning } from './beginning'
import own from './item-card.module.css'

interface ItemCardProps {
  readonly workspaceId: string
  readonly one: RecentItem
  /** Where it is, and when it was changed. */
  readonly about: string
  readonly onPress: () => void
}

/** A document with how it begins, and any other item with a picture of its kind. */
export const ItemCard: FC<ItemCardProps> = ({ workspaceId, one: { projectId, item }, about, onPress }) => (
  <Button className={`${cards.press} ${own.card}`} onPress={onPress}>
    <span className={`${cards.title} ${own.title}`}>
      <KindIcon kind={item.kind} />
      <span>{item.title}</span>
    </span>
    <span className={`${cards.about} ${own.about}`}>{about}</span>
    {item.kind === 'document' ? (
      <Beginning place={{ workspaceId, projectId, id: item.id }} />
    ) : (
      <KindPicture kind={item.kind} />
    )}
  </Button>
)
