import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { RecentItem } from '@ipc/types/recent-item'
import { KindIcon } from '@records/item'
import { momentWords } from '@records/words'
import type { PartSize } from '@records/workspace'
import { Row } from '../cards'
import cards from '../cards/cards.module.css'
import { ItemCard } from './item-card'

export interface ContinueProps {
  readonly size: PartSize
  readonly workspaceId: string
  /** At least one. */
  readonly items: readonly RecentItem[]
  readonly now: Date
  readonly placeOf: (item: RecentItem) => string | undefined
  readonly onOpen: (item: RecentItem) => void
}

/** The items that the person can go on with: the last one, three of them, or these with how each begins. */
export const Continue: FC<ContinueProps> = ({ size, workspaceId, items, now, placeOf, onOpen }) => {
  if (size === 'small') {
    const [last] = items
    return (
      <Button data-size={size} className={`${cards.press} ${cards.glance}`} onPress={() => onOpen(last)}>
        <span className={cards.title}>
          <KindIcon kind={last.item.kind} />
          <span>{last.item.title}</span>
        </span>
        <span className={cards.next}>
          <span className={cards.name}>{placeOf(last)}</span>
          <span className={cards.about}>{momentWords(last.item.updatedAt, now)}</span>
        </span>
      </Button>
    )
  }
  if (size === 'medium') {
    return (
      <div data-size={size} className={cards.card}>
        <ul aria-label="Continue" className={cards.list}>
          {items.map((one) => (
            <li key={one.item.id}>
              <Row
                icon={<KindIcon kind={one.item.kind} />}
                name={one.item.title}
                place={placeOf(one)}
                onPress={() => onOpen(one)}
              />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <ul aria-label="Continue" className={cards.grid}>
      {items.map((one) => (
        <li key={one.item.id}>
          <ItemCard
            workspaceId={workspaceId}
            one={one}
            about={[placeOf(one), momentWords(one.item.updatedAt, now)].filter(Boolean).join(' · ')}
            onPress={() => onOpen(one)}
          />
        </li>
      ))}
    </ul>
  )
}
