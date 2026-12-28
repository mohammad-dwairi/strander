import { type FC, useSyncExternalStore } from 'react'

import { unsavedStyles as styles } from '@features/items'
import type { TicketWritings } from '@records/tracker'

interface UnsavedTicketsProps {
  readonly writings: TicketWritings
}

/** Names the tickets that could not be saved, also when they are not on screen. */
export const UnsavedTickets: FC<UnsavedTicketsProps> = ({ writings }) => {
  const all = useSyncExternalStore(writings.subscribe, writings.all)
  const failed = [...all.values()].filter(({ error }) => error)
  if (failed.length === 0) {
    return null
  }
  return <span className={styles.unsaved}>Not saved: {failed.map(({ saved }) => saved.title).join(', ')}</span>
}
