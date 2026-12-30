import type { FC } from 'react'

import { DayMenu, MenuItem } from '@components/controls'
import { dueName, nearDays } from '@records/reminder'
import type { Captured } from './captured'

interface DayChoiceProps extends Pick<Captured, 'day'> {
  readonly time: string | null
  readonly today: string
  readonly onChange: (change: Partial<Captured>) => void
  /** Called once a day or a time was chosen, to go on with the line. */
  readonly onChosen: () => void
}

/** Chooses the day of a reminder, which makes one of the line. */
export const DayChoice: FC<DayChoiceProps> = ({ day, time, today, onChange, onChosen }) => {
  const words = day ? dueName({ day, time }, today) : undefined
  return (
    <DayMenu
      label={words ? `Remind me: ${words}, change the day` : 'Remind me'}
      tone={day ? 'set' : undefined}
      hasBell={day !== undefined}
      days={nearDays(today)}
      first={today}
      chosen={day}
      onChoose={(day) => {
        onChange({ day })
        onChosen()
      }}
      time={time}
      onChooseTime={(time) => {
        onChange({ day: day ?? today, time })
        onChosen()
      }}
      more={day && <MenuItem name="No reminder" onAction={() => onChange({ day: undefined, time: null })} />}
    >
      {words ?? 'Remind me'}
    </DayMenu>
  )
}
