import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Reminder } from '@ipc/types/reminder'
import { onDay } from '@records/reminder'
import own from './reminders.module.css'

interface DoneForTodayProps {
  /** The first one after today. */
  readonly next?: Reminder
  readonly today: string
}

/** Says that nothing is left for today, and what comes next. */
export const DoneForToday: FC<DoneForTodayProps> = ({ next, today }) => (
  <div className={own.done}>
    <p>
      <Icon name="check" />
      Done for today
    </p>
    {next && (
      <p>
        The next one is {onDay(next.details.day, today)}: {next.details.text}
      </p>
    )}
  </div>
)
