import { type FC, useState } from 'react'
import { Checkbox } from 'react-aria-components'

import { DayMenu, MenuItem } from '@components/controls'
import type { Reminder } from '@ipc/types/reminder'
import type { ReminderDetails } from '@ipc/types/reminder-details'
import { dueName, nearDays } from '@records/reminder'
import { DoneRing } from './done-ring'
import own from './reminders.module.css'

interface RowProps {
  readonly reminder: Reminder
  readonly today: string
  /** Changes what is given of its day and time, and whether it is done. */
  readonly onChange: (due: Partial<Pick<ReminderDetails, 'day' | 'time'>>, isDone: boolean) => void
  readonly onDelete: () => void
}

export const Row: FC<RowProps> = ({ reminder: { details, doneAt }, today, onChange, onDelete }) => {
  const { text, day, time } = details
  const isDone = doneAt !== null
  /** Whether it was done just now, on screen. One that was done before is there at once. */
  const [isNew, setNew] = useState(false)
  const name = dueName(details, today)
  return (
    <div className={own.row}>
      <Checkbox
        className={own.check}
        isSelected={isDone}
        data-new={isNew || undefined}
        onChange={(isDone) => {
          setNew(isDone)
          onChange({}, isDone)
        }}
      >
        <DoneRing isDone={isDone} />
        <span className={own.text}>
          <span>{text}</span>
        </span>
      </Checkbox>
      <DayMenu
        label={`${name}, change the day of “${text}”`}
        // That it is for today is said by where it is.
        tone={day === today && !time ? 'waiting' : day < today && !isDone ? 'late' : undefined}
        days={nearDays(today)}
        first={today}
        chosen={day}
        onChoose={(day) => onChange({ day }, isDone)}
        time={time}
        onChooseTime={(time) => onChange({ time }, isDone)}
        more={<MenuItem isDanger name="Delete reminder" onAction={onDelete} />}
      >
        {day === today && time ? time : name}
      </DayMenu>
    </div>
  )
}
