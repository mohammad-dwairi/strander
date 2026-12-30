import type { FC } from 'react'

import { IconButton } from '@components/controls'
import { LinkedHere, type LinkedHereProps, TicketProperties, type TicketPropertiesProps } from './properties'
import styles from './ticket-views.module.css'

export interface TicketDetailsProps extends TicketPropertiesProps, Omit<LinkedHereProps, 'isBeside'> {
  readonly onHide: () => void
}

/** What is known of the ticket that has the page. */
export const TicketDetails: FC<TicketDetailsProps> = ({ onHide, ...of }) => (
  <section aria-label="Details" className={styles.details}>
    <header className={styles.header}>
      <h2 className={styles.key}>Details</h2>
      <IconButton icon="minus" label="Hide details" onPress={onHide} />
    </header>
    <div className={styles.content}>
      <TicketProperties {...of} />
      <LinkedHere {...of} />
    </div>
  </section>
)
