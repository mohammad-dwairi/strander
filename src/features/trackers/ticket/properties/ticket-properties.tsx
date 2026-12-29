import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Banner, MenuItem } from '@components/controls'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import type { LinkedPulls } from '@records/pull-request'
import { dayOf } from '@records/reminder'
import { isWork, StateWord, useTicket, useTicketTask, type Work } from '@records/tracker'
import { errorWords } from '@records/words'
import { Choice } from './choice'
import { DueProperty } from './due-property'
import { EpicProperty } from './epic-property'
import { KindProperty } from './kind-property'
import { LabelPicker } from './label-picker'
import { LinkedHere } from './linked-here'
import { PriorityProperty } from './priority-property'
import { Row } from './row'
import { SprintProperties } from './sprint-properties'
import styles from './ticket-properties.module.css'

export interface TicketPropertiesProps {
  readonly tracker: TrackerAt
  readonly work: Work
  readonly summary: TicketSummary
  readonly now: Date
  /** The plans, documents and canvases of the project. */
  readonly items: readonly ItemSummary[]
  readonly onOpen: (ticketId: string) => void
  readonly onOpenItem: (id: string) => void
  readonly pulls: LinkedPulls
}

/** The choices about a ticket, each with a menu, and the plans, documents and canvases that it is linked to. */
export const TicketProperties: FC<TicketPropertiesProps> = ({
  tracker,
  work,
  summary,
  now,
  items,
  onOpen,
  onOpenItem,
  pulls
}) => {
  const { id, kind } = summary
  const task = useTicketTask(tracker)
  const { data: ticket } = useTicket(tracker, id)
  const set = (...properties: TicketProperty[]) => task.mutate({ id, do: 'arrange', properties })
  const column = work.columnOf(summary)
  const whole = kind === 'subtask' ? work.ticket(summary.parentId) : undefined

  return (
    <>
      <section aria-label="Properties">
        <KindProperty summary={summary} set={set} />
        {whole && (
          <Row name="Part of">
            <Button className={styles.value} onPress={() => onOpen(whole.id)}>
              <span className={styles.cut}>
                {work.keyOf(whole)} {whole.title}
              </span>
            </Button>
          </Row>
        )}
        {kind !== 'epic' && (
          <Choice name="Status" value={<StateWord {...column} />}>
            {work.columns.map(({ id, name }) => (
              <MenuItem
                key={id}
                name={name}
                isCurrent={id === column.id}
                onAction={() => set({ name: 'column', value: id })}
              />
            ))}
          </Choice>
        )}
        <PriorityProperty priority={summary.priority} set={set} />
        <EpicProperty work={work} summary={summary} set={set} onOpen={onOpen} />
        {isWork(summary) && work.tracker.details.usesSprints && (
          <SprintProperties work={work} summary={summary} set={set} />
        )}
        <DueProperty due={summary.due} today={dayOf(now)} isDone={work.isDone(summary)} set={set} />
        <Row name="Labels">
          <LabelPicker
            labels={summary.labels}
            known={work.labels}
            onChange={(labels) => set({ name: 'labels', value: [...labels] })}
          />
        </Row>
      </section>
      <LinkedHere
        items={items}
        linkedIds={ticket?.linked}
        pullRequests={summary.pullRequests}
        pulls={pulls}
        onLink={(itemId, isLinked) => task.mutate({ id, do: 'link', itemId, isLinked })}
        onUnlinkPull={(linkId) => task.mutate({ id, do: 'unlink-pull-request', linkId })}
        onOpenItem={onOpenItem}
      />
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
    </>
  )
}
