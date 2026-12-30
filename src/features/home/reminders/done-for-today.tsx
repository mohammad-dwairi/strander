import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Reminder } from '@ipc/types/reminder'
import { dayName } from '@records/reminder'
import own from './reminders.module.css'

interface DoneForTodayProps {
  /** The first one after today. */
  readonly next?: Reminder
  readonly today: string
}

/** Says that nothing is left for today, and what comes next. */
export const DoneForToday: FC<DoneForTodayProps> = ({ next, today }) => {
  const day = next && dayName(next.details.day, today)
  return (
    <div className={own.done}>
      <p>
        <Icon name="check" />
        Done for today
      </p>
      {day && (
        <p>
          The next one is {day === 'Tomorrow' ? 'tomorrow' : `on ${day}`}: {next.details.text}
        </p>
      )}
    </div>
  )
}
