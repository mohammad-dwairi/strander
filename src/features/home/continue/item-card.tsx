import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { RecentItem } from '@ipc/types/recent-item'
import { KindIcon } from '@records/item'
import { KindPicture } from '../cards'
import cards from '../cards/cards.module.css'
import own from './item-card.module.css'
import { useBeginning } from './use-beginning'

interface ItemCardProps {
  readonly workspaceId: string
  readonly one: RecentItem
  /** Where it is, and when it was changed. */
  readonly about: string
  readonly onPress: () => void
}

/** An item with how it begins, or with a picture of its kind when that is in no words. */
export const ItemCard: FC<ItemCardProps> = ({ workspaceId, one: { projectId, item }, about, onPress }) => {
  const words = useBeginning({ workspaceId, projectId, id: item.id })
  return (
    <Button className={`${cards.press} ${own.card}`} onPress={onPress}>
      <span className={`${cards.title} ${own.title}`}>
        <KindIcon kind={item.kind} />
        <span>{item.title}</span>
      </span>
      <span className={`${cards.about} ${own.about}`}>{about}</span>
      {words ? <span className={own.words}>{words}</span> : words === '' && <KindPicture kind={item.kind} />}
    </Button>
  )
}
