import type { FC } from 'react'

import { Hint } from '@components/controls'
import { type useTicketNote } from '@features/agents'
import styles from './ticket-card.module.css'

interface AppOfTicketProps {
  readonly note: NonNullable<ReturnType<typeof useTicketNote>>
}

/** The app that has a ticket or has just changed it. What it did is told while the pointer rests on its name. */
export const AppOfTicket: FC<AppOfTicketProps> = ({ note: { app, words } }) => (
  <span role="img" aria-label={words} className={styles.app}>
    <Hint text={words} saysMore>
      {app}
    </Hint>
  </span>
)
