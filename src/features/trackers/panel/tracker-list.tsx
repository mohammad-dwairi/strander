import type { FC } from 'react'
import { Button as CardButton } from 'react-aria-components'

import { Button, IconButton } from '@components/controls'
import { Part } from '@components/lists'
import { EmptyRow } from '@components/nothing'
import type { TrackerSummary } from '@ipc/types/tracker-summary'
import { leftWords, Progress, TrackerIcon } from '@records/tracker'
import styles from './tracker-list.module.css'

export interface TrackerListProps {
  /** Nothing until they are read. */
  readonly trackers?: readonly TrackerSummary[]
  readonly today: string
  readonly onOpen: (id: string) => void
  readonly onNew: () => void
}

/** "Sprint 4, 3 days left" */
const sprintWords = ({ running }: TrackerSummary, today: string) => {
  if (!running) {
    return 'No sprint'
  }
  const { days } = running.details
  return [`Sprint ${running.number}`, days && leftWords(days, today).toLowerCase()].filter(Boolean).join(', ')
}

/** The trackers of a project on its home page, each with how far it is, or how far the sprint is that runs in it. */
export const TrackerList: FC<TrackerListProps> = ({ trackers, today, onOpen, onNew }) =>
  trackers && (
    <Part title="Trackers" actions={<IconButton icon="plus" label="New tracker" onPress={onNew} />}>
      {trackers.length === 0 ? (
        <EmptyRow says="No trackers yet.">
          <Button onPress={onNew}>New tracker</Button>
        </EmptyRow>
      ) : (
        <ul aria-label="Trackers" className={styles.list}>
          {trackers.map((summary) => {
            const { id, details } = summary.tracker
            const { tickets, underWay, done } = summary.progress
            return (
              <li key={id}>
                <CardButton className={styles.card} onPress={() => onOpen(id)}>
                  <span className={styles.about}>
                    <TrackerIcon />
                    <span className={styles.name}>{details.name}</span>
                    <span className={styles.note}>{sprintWords(summary, today)}</span>
                  </span>
                  <span className={styles.counts}>
                    <span>{tickets === 0 ? 'No tickets yet' : `${underWay} in progress`}</span>
                    {tickets > 0 && <span>{`${done} of ${tickets} done`}</span>}
                  </span>
                  <Progress part={done} whole={tickets} />
                </CardButton>
              </li>
            )
          })}
        </ul>
      )}
    </Part>
  )
