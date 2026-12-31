import { type FC, useState } from 'react'

import { DayMenu, Dialog, TextField } from '@components/controls'
import { dayAfter, dayName, nearDays } from '@records/reminder'
import { useSprintTask } from '@records/tracker'
import { count, errorWords } from '@records/words'
import type { SprintDialogProps } from '../dialog-props'
import styles from '../tracker-dialogs.module.css'

/** How long a sprint is until the person says something else, in days. */
const USUAL_LENGTH = 14

interface SprintFormProps extends SprintDialogProps {
  readonly today: string
  readonly isStart: boolean
}

/** What a person says about a sprint, before it starts or at any time: what it is for, and its days. */
export const SprintForm: FC<SprintFormProps> = ({ at, sprint, today, isStart, onDone, onClose }) => {
  const { id, number, revision, details } = sprint
  const [goal, setGoal] = useState(details.goal)
  const [days, setDays] = useState(
    details.days ?? (isStart ? { first: today, last: dayAfter(today, USUAL_LENGTH - 1) } : null)
  )
  const task = useSprintTask(at)
  const lengths = days
    ? [1, 2, 3, 4].map((weeks) => {
        const day = dayAfter(days.first, weeks * 7 - 1)
        return {
          day,
          name: count(weeks, 'week'),
          date: dayName(day, today)
        }
      })
    : []
  return (
    <Dialog
      title={isStart ? `Start Sprint ${number}` : `Sprint ${number}`}
      action={isStart ? 'Start sprint' : 'Save'}
      isPending={task.isPending}
      problem={errorWords(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id,
            do: isStart ? 'start' : 'change',
            revision,
            details: { goal: goal.trim(), days }
          },
          { onSuccess: onDone }
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Goal"
        isOptional
        placeholder="What is true once it is over?"
        value={goal}
        onChange={setGoal}
        maxLength={300}
        autoFocus
      />
      <div className={styles.days}>
        <span>From</span>
        <DayMenu
          label="First day"
          tone="set"
          days={nearDays(today)}
          first={days && days.first < today ? days.first : today}
          chosen={days?.first}
          onChoose={(first) =>
            setDays({
              first,
              last: days && days.last >= first ? days.last : dayAfter(first, USUAL_LENGTH - 1)
            })
          }
        >
          {days ? dayName(days.first, today) : 'Choose a day'}
        </DayMenu>
        {days && (
          <>
            <span>to</span>
            <DayMenu
              label="Last day"
              tone="set"
              days={lengths}
              first={days.first}
              chosen={days.last}
              onChoose={(last) => setDays({ ...days, last })}
            >
              {dayName(days.last, today)}
            </DayMenu>
          </>
        )}
      </div>
    </Dialog>
  )
}
