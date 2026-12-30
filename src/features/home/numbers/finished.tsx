import type { FC } from 'react'

import type { NamedTicket } from '@ipc/types/named-ticket'
import type { Pulse } from '@ipc/types/pulse'
import { dayName, dayOf } from '@records/reminder'
import { KindMark } from '@records/tracker'
import type { PartSize } from '@records/workspace'
import { Row } from '../cards'
import cards from '../cards/cards.module.css'
import { Legend } from './legend'
import styles from './numbers.module.css'
import { WeekColumns } from './week-columns'
import { finishedByWeek } from './weeks-of-work'

interface FinishedProps {
  readonly size: PartSize
  readonly pulse: Pulse
  readonly today: string
  readonly onOpenTicket: (ticket: NamedTicket) => void
}

/** The weeks that a small one draws. */
const FEW = 8

/** The tickets that a large one names, which is as many as stand beside the weeks. */
const MOST_NAMED = 4

/** The tickets that were finished: this week, in each of 13 weeks, and with more room the last ones by name. */
export const Finished: FC<FinishedProps> = ({ size, pulse: { days, lastFinished }, today, onOpenTicket }) => {
  const weeks = finishedByWeek(days, today)
  if (size === 'small') {
    const { person, apps } = weeks.at(-1)!
    return (
      <div data-size={size} className={`${cards.card} ${cards.glance}`}>
        <p className={cards.number}>
          {person + apps}
          <span>this week</span>
        </p>
        <div>
          <WeekColumns weeks={weeks.slice(-FEW)} isNamed={false} />
          <Legend names={['You', 'AI apps']} />
        </div>
      </div>
    )
  }
  const chart = (
    <div className={styles.chart}>
      <div className={styles.about}>
        <span>Finished in each week</span>
        <Legend names={['You', 'AI apps']} />
      </div>
      <WeekColumns weeks={weeks} isNamed />
    </div>
  )
  if (size === 'medium') {
    return (
      <div data-size={size} className={cards.card}>
        {chart}
      </div>
    )
  }
  const whenOf = (at: string) =>
    dayName(dayOf(new Date(at)), today).replace(/^(Today|Yes)/, (word) => word.toLowerCase())
  return (
    <div data-size={size} className={`${cards.card} ${styles.beside} ${styles.tall}`}>
      {chart}
      <div className={cards.groups}>
        <div>
          <h3 className={cards.heading}>Finished last</h3>
          <ul aria-label="Finished last" className={cards.list}>
            {lastFinished.slice(0, MOST_NAMED).map((ticket) => (
              <li key={ticket.id}>
                <Row
                  icon={<KindMark kind={ticket.kind} />}
                  lead={ticket.name}
                  name={ticket.title}
                  place={`${ticket.app ?? 'You'}, ${whenOf(ticket.at)}`}
                  isStacked
                  onPress={() => onOpenTicket(ticket)}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
