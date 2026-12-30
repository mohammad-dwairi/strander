import { type FC, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Choices, DayCalendar, Dialog, TextField, TimeField } from '@components/controls'
import { typedTime } from '@components/time'
import { silenceWords, useNotifications, whenWords } from '@records/notification'
import { clockOf, dayName, dayOf, nearDays, useCreateReminder } from '@records/reminder'
import { errorWords } from '@records/words'

export interface NewReminderProps {
  /** The id of Personal, which every reminder is in. */
  readonly personalId: string
  readonly now: Date
  readonly onClose: () => void
}

/** Any day but the few that are offered by name. */
const OTHER = 'other'

/** Asks for a reminder, wherever the person is. */
export const NewReminder: FC<NewReminderProps> = ({ personalId, now, onClose }) => {
  const [id] = useState(() => newId())
  const [text, setText] = useState('')
  const today = dayOf(now)
  const [day, setDay] = useState(today)
  const [isOther, setOther] = useState(false)
  const [typed, setTyped] = useState(() => typedTime())
  const isNear = nearDays(today).some((near) => near.day === day)
  const notifications = useNotifications()
  const help =
    notifications?.standing === 'unavailable'
      ? undefined
      : (silenceWords(notifications) ?? whenWords({ day, time: typed.time }, { today, clock: clockOf(now) }))
  const { mutate, isPending, error } = useCreateReminder()
  return (
    <Dialog
      title="New reminder"
      sign={{ icon: 'bell', of: 'reminder' }}
      about="Tells you about something on the day you choose. Only you see it, on Home."
      action="Set reminder"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        mutate(
          {
            workspaceId: personalId,
            id,
            details: {
              text: text.trim(),
              day: day < today ? today : day,
              time: typed.time ?? null
            }
          },
          { onSuccess: onClose }
        )
      }
      onClose={onClose}
    >
      <TextField
        label="What to think of"
        value={text}
        onChange={setText}
        validate={(text) => (text.trim() ? null : 'Say what to remind you of.')}
        maxLength={300}
        autoFocus
      />
      <Choices
        label="Day"
        value={isOther ? OTHER : day}
        onChange={(id) => {
          setOther(id === OTHER)
          if (id !== OTHER) {
            setDay(id)
          }
        }}
        choices={[
          ...nearDays(today).map(({ day, name }) => ({ id: day, name })),
          { id: OTHER, name: isOther && !isNear ? dayName(day, today) : 'Another day' }
        ]}
      />
      {isOther && <DayCalendar first={today} chosen={day} onChoose={setDay} />}
      <TimeField typed={typed} onType={setTyped} help={help} />
    </Dialog>
  )
}
