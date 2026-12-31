import type { FC } from 'react'

import { Panel } from '@components/panel'
import { LinkedHere, type LinkedHereProps, TicketProperties, type TicketPropertiesProps } from './properties'
import styles from './ticket-views.module.css'

export interface TicketDetailsProps extends TicketPropertiesProps, Omit<LinkedHereProps, 'isBeside'> {
  readonly onHide: () => void
}

/** What is known of the ticket that has the page. */
export const TicketDetails: FC<TicketDetailsProps> = ({ onHide, ...of }) => (
  <Panel label="Details" side="right" property="--width-details" hide={{ label: 'Hide details', onPress: onHide }}>
    <div className={styles.known}>
      <TicketProperties {...of} />
      <LinkedHere {...of} />
    </div>
  </Panel>
)
