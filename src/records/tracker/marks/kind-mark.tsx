import type { FC } from 'react'

import { Icon, type IconName } from '@components/controls'
import type { TicketKind } from '@ipc/types/ticket-kind'
import { ticketWords } from '../ticket-words'
import styles from './marks.module.css'

const icons: Record<TicketKind, IconName> = {
  story: 'bookmark',
  task: 'task',
  bug: 'bug',
  epic: 'bolt',
  subtask: 'subtask'
}

interface KindMarkProps {
  readonly kind: TicketKind
}

/** What a ticket is, as an icon in the colour of its kind. */
export const KindMark: FC<KindMarkProps> = ({ kind }) => (
  <span role="img" aria-label={ticketWords[kind]} data-ticket={kind} className={styles.kind}>
    <Icon name={icons[kind]} />
  </span>
)
