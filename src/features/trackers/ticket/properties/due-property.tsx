import type { FC } from 'react'

import { DayMenu, MenuItem } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import { dayName, nearDays } from '@records/reminder'
import { Row } from './row'
import styles from './ticket-properties.module.css'

export interface DuePropertyProps {
  readonly due: string | null
  readonly today: string
  readonly isDone: boolean
  readonly set: (...properties: TicketProperty[]) => void
}

/** The day that a ticket is due. */
export const DueProperty: FC<DuePropertyProps> = ({ due, today, isDone, set }) => (
  <Row name="Due">
    <span className={styles.day}>
      <DayMenu
        label={due ? `Due ${dayName(due, today)}` : 'Due'}
        tone={due && due < today && !isDone ? 'late' : 'set'}
        days={nearDays(today)}
        first={today}
        chosen={due ?? undefined}
        onChoose={(day) => set({ name: 'due', value: day })}
        more={due && <MenuItem name="No day" onAction={() => set({ name: 'due', value: null })} />}
      >
        {due ? dayName(due, today) : 'None'}
      </DayMenu>
    </span>
  </Row>
)
