import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { Agent } from '@ipc/types/agent'
import type { LateTicket } from '@ipc/types/late-ticket'
import { dayName } from '@records/reminder'
import { KindMark } from '@records/tracker'
import styles from './home.module.css'
import own from './needs-you.module.css'

export interface NeedsYouProps {
  /** The AI apps that wait for an answer in this workspace. */
  readonly asking: readonly Agent[]
  readonly late: readonly LateTicket[]
  readonly today: string
  readonly onAnswer: () => void
  readonly onOpenTicket: (ticket: LateTicket) => void
}

/** What waits for the person: the questions of AI apps, and the tickets whose day has come. */
export const NeedsYou: FC<NeedsYouProps> = ({ asking, late, today, onAnswer, onOpenTicket }) => (
  <section className={styles.section}>
    <h2 className={styles.label}>Needs you</h2>
    <ul aria-label="Needs you" className={own.list}>
      {asking.map(({ id, app, status }) => (
        <li key={id}>
          <Button className={own.row} onPress={onAnswer}>
            <span className={own.asking}>
              <Icon name="agent" />
            </span>
            <span className={own.words}>
              <span className={own.name}>{status.is === 'asking' && status.question.text}</span>
              <span className={own.why}>{app} waits for your answer</span>
            </span>
          </Button>
        </li>
      ))}
      {late.map((ticket) => (
        <li key={ticket.id}>
          <Button className={own.row} onPress={() => onOpenTicket(ticket)}>
            <KindMark kind={ticket.kind} />
            <span className={own.words}>
              <span className={own.name}>
                {ticket.name} {ticket.title}
              </span>
              <span className={own.why}>
                {ticket.due === today ? 'Is due today' : `Was due ${wasDue(ticket.due, today)}`}
              </span>
            </span>
          </Button>
        </li>
      ))}
    </ul>
  </section>
)

const wasDue = (day: string, today: string) => {
  const name = dayName(day, today)
  return name === 'Yesterday' ? 'yesterday' : `on ${name}`
}
