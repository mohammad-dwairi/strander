import type { FC } from 'react'

import type { RecentItem } from '@ipc/types/recent-item'
import { KindIcon } from '@records/item'
import { nearMoment } from '@records/words'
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

/** The three items that the person can go on with: when each was changed, where it is, or how it begins. */
export const Continue: FC<ContinueProps> = ({ size, workspaceId, items, now, placeOf, onOpen }) => {
  if (size !== 'large') {
    const isSmall = size === 'small'
    return (
      <div data-size={size} className={cards.card}>
        <ul aria-label="Continue" className={cards.list}>
          {items.map((one) => {
            const when = nearMoment(one.item.updatedAt, now)
            return (
              <li key={one.item.id}>
                <Row
                  icon={<KindIcon kind={one.item.kind} />}
                  name={one.item.title}
                  place={isSmall ? when[0].toUpperCase() + when.slice(1) : placeOf(one)}
                  isStacked={isSmall}
                  onPress={() => onOpen(one)}
                />
              </li>
            )
          })}
        </ul>
      </div>
    )
  }
  return (
    <ul aria-label="Continue" className={cards.starts}>
      {items.map((one) => (
        <li key={one.item.id}>
          <ItemCard
            workspaceId={workspaceId}
            one={one}
            about={[placeOf(one), nearMoment(one.item.updatedAt, now)].filter(Boolean).join(', ')}
            onPress={() => onOpen(one)}
          />
        </li>
      ))}
    </ul>
  )
}
