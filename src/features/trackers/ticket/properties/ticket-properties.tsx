import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Banner, MenuItem } from '@components/controls'
import { LabelPicker, LabelPills } from '@components/labels'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import { dayOf } from '@records/reminder'
import { isWork, StateMark, StateWord, useTicketTask, type Work } from '@records/tracker'
import { errorWords } from '@records/words'
import { Choice } from './choice'
import { DueProperty } from './due-property'
import { EpicProperty } from './epic-property'
import { KindProperty } from './kind-property'
import { PriorityProperty } from './priority-property'
import { Row } from './row'
import { SprintProperties } from './sprint-properties'
import styles from './ticket-properties.module.css'

export interface TicketPropertiesProps {
  readonly tracker: TrackerAt
  readonly work: Work
  readonly summary: TicketSummary
  readonly now: Date
  readonly onOpen: (ticketId: string) => void
}

/** The choices about a ticket, each with a menu. */
export const TicketProperties: FC<TicketPropertiesProps> = ({ tracker, work, summary, now, onOpen }) => {
  const { id, kind } = summary
  const task = useTicketTask(tracker)
  const set = (property: TicketProperty) => task.mutate({ id, do: 'arrange', properties: [property] })
  const column = work.columnOf(summary)
  const whole = kind === 'subtask' ? work.ticket(summary.parentId) : undefined

  return (
    <>
      <section aria-label="Properties" className={styles.rows}>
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
          <Choice name="Status" value={<StateWord {...column} isFurther={work.isFurther(column)} hasMark />}>
            {work.columns.map((one) => (
              <MenuItem
                key={one.id}
                icon={<StateMark meaning={one.meaning} isFurther={work.isFurther(one)} />}
                name={one.name}
                isCurrent={one.id === column.id}
                onAction={() => set({ name: 'column', value: one.id })}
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
            trigger={
              <Button aria-label="Labels" className={styles.value}>
                {summary.labels.length === 0 ? (
                  'None'
                ) : (
                  <span className={styles.labels}>
                    <LabelPills labels={summary.labels} />
                  </span>
                )}
              </Button>
            }
            labels={summary.labels}
            known={work.labels}
            onChange={(labels) => set({ name: 'labels', value: [...labels] })}
          />
        </Row>
      </section>
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
    </>
  )
}
