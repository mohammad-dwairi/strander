import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { detailsStyles as details } from '@features/items'
import { KindMark, StateWord, useLinkedTickets } from '@records/tracker'
import styles from './linked-tickets.module.css'

export interface LinkedTicketsProps {
  readonly workspaceId: string
  readonly projectId: string
  readonly itemId: string
  readonly onOpen: (trackerId: string, ticketId: string) => void
}

/** The items of trackers that link to an item, and how far each is. */
export const LinkedTickets: FC<LinkedTicketsProps> = ({ onOpen, ...of }) => {
  const { data } = useLinkedTickets(of.workspaceId, of.projectId, of.itemId)
  if (!data || data.length === 0) {
    return null
  }
  return (
    <section>
      <div className={details.head}>
        <h3 className={details.heading}>Items that link here</h3>
      </div>
      <ul aria-label="Items that link here" className={details.list}>
        {data.map(({ trackerId, trackerKey, column, ticket }) => (
          <li key={ticket.id} className={details.link}>
            <Button className={details.row} onPress={() => onOpen(trackerId, ticket.id)}>
              <KindMark kind={ticket.kind} />
              <span className={styles.key}>
                {trackerKey}-{ticket.number}
              </span>
              <span className={details.name}>{ticket.title}</span>
              {ticket.kind !== 'epic' && (
                <span className={styles.state}>
                  <StateWord {...column} />
                </span>
              )}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
