import type { FC, ReactNode } from 'react'

import { Button, Hint, Icon, MenuItem, MoreMenu } from '@components/controls'
import type { Sprint } from '@ipc/types/sprint'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { daysWords, found, leftWords, pointsOf, type Target } from '@records/tracker'
import { count } from '@records/words'
import { AddItem } from '../add-item'
import { useShown, type ViewProps } from '../board'
import { useMoveTickets } from '../drag'
import { TicketRow } from '../ticket-card'
import styles from './backlog-view.module.css'
import { FinishedSprints } from './finished-sprints'
import { NoSprintPlanned } from './no-sprint-planned'

/** What a person asks for about a sprint from the backlog. */
export type SprintAsk = 'edit' | 'start' | 'finish' | 'delete'

export interface BacklogViewProps extends Omit<ViewProps, 'tickets'> {
  readonly find: string
  /** The list whose field for a new ticket is open. */
  readonly addingTo?: string
  readonly onAddingTo: (change: (id: string | undefined) => string | undefined) => void
  readonly onSprint: (ask: SprintAsk, sprint: Sprint) => void
  /** Plans another sprint. */
  readonly onPlan: () => void
}

interface Section extends Target {
  readonly name: string
  readonly note: string
  /** What there is no room for in the note. */
  readonly more?: string
  readonly sprint?: Sprint
  readonly empty: string
  /** What a ticket that is made here starts with. */
  readonly start: readonly TicketProperty[]
  readonly action?: ReactNode
}

/** The id of the list with what is in no sprint. */
export const BACKLOG = 'backlog'

const FIRST = { of: 'rows', words: 'Everything that could be done waits here, the most important first.' } as const

const NOT_FOUND = 'Nothing here has these words.'

/**
 * All of a tracker in lists. With sprints: the one that runs, the planned ones and the backlog, which tickets are planned
 * between. Without them: a list for each column.
 */
export const BacklogView: FC<BacklogViewProps> = ({
  work,
  find,
  today,
  openId,
  onTask,
  onCreate,
  onOpen,
  onOpenTab,
  onDelete,
  addingTo,
  onAddingTo,
  onSprint,
  onPlan
}) => {
  const { tracker, columns, running, openSprints, finished } = work
  const { usesSprints } = tracker.details
  const more = useShown()
  const tickets = found(work, work.work, find)
  const isLooking = find.trim() !== ''

  const ofSprint = (sprint: Sprint): Section => {
    const { id, number, state, details } = sprint
    const isIn = (ticket: TicketSummary) => work.sprintOf(ticket)?.id === id
    // What is looked for is all that is listed, and what the sprint holds stays the same.
    const mine = work.work.filter(isIn)
    const isRunning = state === 'running'
    const points = pointsOf(mine)
    return {
      id,
      name: `Sprint ${number}`,
      sprint,
      tickets: tickets.filter(isIn),
      note: [
        details.goal,
        sentence(
          details.days && !isRunning && daysWords(details.days, today),
          count(points, 'point'),
          details.days && isRunning && leftWords(details.days, today).toLowerCase()
        )
      ]
        .filter(Boolean)
        .join('. '),
      more: [
        details.goal,
        sentence(
          details.days && daysWords(details.days, today),
          count(mine.length),
          `${pointsOf(mine.filter(work.isDone))} of ${count(points, 'point')} done`
        )
      ]
        .filter(Boolean)
        .join('. '),
      empty: isLooking ? NOT_FOUND : 'Drag items here to plan this sprint.',
      change: ({ sprintId }) => (sprintId === id ? [] : [{ name: 'sprint', value: id }]),
      start: [{ name: 'sprint', value: id }],
      action: (
        <>
          {isRunning && (
            <Button kind="quiet" onPress={() => onSprint('finish', sprint)}>
              Finish sprint
            </Button>
          )}
          {!running && mine.length > 0 && <Button onPress={() => onSprint('start', sprint)}>Start sprint</Button>}
          <MoreMenu>
            <MenuItem icon={<Icon name="pencil" />} name="Goal and dates…" onAction={() => onSprint('edit', sprint)} />
            {!isRunning && (
              <MenuItem
                isDanger
                icon={<Icon name="trash" />}
                name="Delete sprint…"
                onAction={() => onSprint('delete', sprint)}
              />
            )}
          </MoreMenu>
        </>
      )
    }
  }
  const inBacklog = (): Section => {
    // What is done is out of the way, unless it is looked for.
    const mine = tickets.filter((ticket) => !work.sprintOf(ticket) && (isLooking || !work.isDone(ticket)))
    return {
      id: BACKLOG,
      name: 'Backlog',
      tickets: mine,
      note: count(mine.length),
      more: `${count(mine.length)}, ${count(pointsOf(mine), 'point')}`,
      empty: isLooking ? NOT_FOUND : 'Nothing waits here.',
      change: (ticket) => (work.sprintOf(ticket) ? [{ name: 'sprint', value: null }] : []),
      start: [],
      action: openSprints.length > 0 && <Button onPress={onPlan}>Plan a sprint</Button>
    }
  }
  const sections: readonly Section[] = usesSprints
    ? [...openSprints.map(ofSprint), inBacklog()]
    : columns.map(({ id, name }): Section => {
        const mine = tickets.filter(({ columnId }) => columnId === id)
        return {
          id,
          name,
          tickets: mine,
          note: count(mine.length),
          empty: isLooking ? NOT_FOUND : 'Nothing here.',
          change: ({ columnId }) => (columnId === id ? [] : [{ name: 'column', value: id }]),
          start: [{ name: 'column', value: id }]
        }
      })
  /** The list that says how to begin, as long as nothing is in the tracker. */
  const firstId = work.work.length === 0 ? (usesSprints ? BACKLOG : columns[0]?.id) : undefined
  const { handlers, over } = useMoveTickets({
    work,
    targets: sections,
    beside: (id, by) => sections[sections.findIndex((section) => section.id === id) + by]?.id,
    onTask,
    onOpen,
    onOpenTab,
    onDelete
  })

  return (
    <div data-scroller className={styles.scroller}>
      {usesSprints && openSprints.length === 0 && <NoSprintPlanned onPlan={onPlan} />}
      {sections.map((section) => (
        <section key={section.id} aria-label={section.name} data-target={section.id} className={styles.section}>
          <header className={styles.header}>
            <h2 className={styles.name}>{section.name}</h2>
            {section.sprint?.state === 'running' && <span className={styles.badge}>Running</span>}
            <Hint
              text={section.more ?? section.note}
              saysMore={section.more !== undefined}
              className={`selectable ${styles.note}`}
            >
              {section.note}
            </Hint>
            {section.action}
          </header>
          <ul aria-label={section.name} className={styles.rows}>
            {section.tickets.slice(0, more.shown(section.id)).map((ticket) => (
              <li key={ticket.id}>
                <TicketRow
                  work={work}
                  ticket={ticket}
                  today={today}
                  isOpen={ticket.id === openId}
                  handlers={handlers(ticket, section)}
                />
              </li>
            ))}
          </ul>
          {more.button(section)}
          {section.tickets.length === 0 && section.id !== firstId && <p className={styles.empty}>{section.empty}</p>}
          <AddItem
            first={section.id === firstId ? FIRST : undefined}
            isOpen={addingTo === section.id}
            onOpenChange={(isOpen) => onAddingTo((id) => (isOpen ? section.id : id === section.id ? undefined : id))}
            onAdd={(title) => onCreate(title, section.start)}
          />
        </section>
      ))}
      {usesSprints && finished.length > 0 && <FinishedSprints sprints={finished} today={today} />}
      {over}
    </div>
  )
}

/** What there is to say, with a comma between each. */
const sentence = (...said: readonly (string | false | null | undefined)[]) => said.filter(Boolean).join(', ')
