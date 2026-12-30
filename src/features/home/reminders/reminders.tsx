import { type FC, useEffect, useEffectEvent, useRef } from 'react'

import { Banner } from '@components/controls'
import type { Reminder } from '@ipc/types/reminder'
import { silenceWords, useNotifications } from '@records/notification'
import { dayAfter, dayOf, useChangeReminder, useDeleteReminder } from '@records/reminder'
import { errorWords } from '@records/words'
import type { PartSize } from '@records/workspace'
import { Group } from '../cards'
import cards from '../cards/cards.module.css'
import { DoneForToday } from './done-for-today'
import own from './reminders.module.css'
import { Row } from './row'

export interface RemindersProps {
  readonly size: PartSize
  readonly workspaceId: string
  /** The ones of `shownOn`, and at least one. */
  readonly reminders: readonly Reminder[]
  readonly today: string
  /** What the person pressed a notification about: one of them, or all. */
  readonly sought?: Sought
  /** Called once it is in sight. */
  readonly onFound: () => void
}

export interface Sought {
  readonly id: string | null
}

/** What sorts by its day, and those of one day by their time. One without a time is for the whole day, so it is first. */
const orderOf = ({ details: { day, time } }: Reminder) => `${day} ${time ?? ''}`

/** How long the row that a notification led to is marked, in milliseconds. */
const MARKED = 2400

/** The reminders that are not done, and those that were done today, by their day and time. */
export const shownOn = (today: string, reminders: readonly Reminder[]) =>
  reminders
    .filter(({ doneAt }) => !doneAt || dayOf(new Date(doneAt)) === today)
    .toSorted((a, b) => (orderOf(a) < orderOf(b) ? -1 : 1))

/** What the person has to think of today, also what is late, and after it what comes later. */
export const Reminders: FC<RemindersProps> = ({ size, workspaceId, reminders, today, sought, onFound }) => {
  const change = useChangeReminder()
  const remove = useDeleteReminder()
  const silence = silenceWords(useNotifications())
  const part = useRef<HTMLDivElement>(null)
  const found = useEffectEvent(onFound)
  useEffect(() => {
    if (!sought) {
      return
    }
    part.current?.scrollIntoView({ block: 'nearest' })
    const row = [...part.current!.querySelectorAll('li')].find(({ dataset }) => dataset.id === sought.id)
    row?.scrollIntoView({ block: 'nearest' })
    row?.querySelector('input')?.focus()
    row?.animate([{ backgroundColor: 'var(--bg-row-selected)' }, { backgroundColor: 'transparent' }], MARKED)
    found()
  }, [sought])
  const nextWeek = dayAfter(today, 7)
  const until = (from: string, to: string) => reminders.filter(({ details: { day } }) => from < day && day <= to)
  const forToday = until('', today)
  const later = reminders.filter(({ details }) => details.day > today)
  const error = change.error ?? remove.error

  const rowOf = (reminder: Reminder) => (
    <li key={reminder.id} data-id={reminder.id}>
      <Row
        reminder={reminder}
        today={today}
        onChange={(due, isDone) => {
          // The answer has the revision that the next change is made on.
          if (change.isPending) {
            return
          }
          remove.reset()
          const { id, revision, details } = reminder
          change.mutate({ workspaceId, id, revision, details: { ...details, ...due }, isDone })
        }}
        onDelete={() => {
          const { id, revision } = reminder
          change.reset()
          remove.mutate({ workspaceId, id, revision })
        }}
      />
    </li>
  )
  const told = silence && reminders.some(({ doneAt }) => !doneAt) && <p className={own.silence}>{silence}</p>
  if (size === 'large') {
    return (
      <div ref={part}>
        {error && <Banner>{errorWords(error)}</Banner>}
        <div data-size={size} className={`${cards.card} ${own.large}`}>
          <div className={cards.groups}>
            <Group title="Today" none="Nothing for today.">
              {forToday.map(rowOf)}
            </Group>
            <Group title="Next seven days" none="Nothing yet.">
              {until(today, nextWeek).map(rowOf)}
            </Group>
            <Group title="Later" none="Nothing yet.">
              {later.filter(({ details }) => details.day > nextWeek).map(rowOf)}
            </Group>
          </div>
          {told}
        </div>
      </div>
    )
  }
  const open = forToday.filter(({ doneAt }) => !doneAt).length
  return (
    <div ref={part}>
      {error && <Banner>{errorWords(error)}</Banner>}
      <div data-size={size} className={`${cards.card} ${own.card}`}>
        {open === 0 && forToday.length > 0 && <DoneForToday next={later.at(0)} today={today} />}
        {size === 'small' && open > 0 && (
          <p className={cards.number}>
            {open}
            <span>today</span>
          </p>
        )}
        <div className={own.lists}>
          {forToday.length > 0 && (
            <ul aria-label="Today" className={cards.list}>
              {forToday.map(rowOf)}
            </ul>
          )}
          {later.length > 0 && (
            <ul aria-label="Later" className={cards.list}>
              {later.map(rowOf)}
            </ul>
          )}
          {told}
        </div>
      </div>
    </div>
  )
}
