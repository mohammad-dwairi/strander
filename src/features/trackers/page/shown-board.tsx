import type { FC } from 'react'

import type { Sprint } from '@ipc/types/sprint'
import { found, type TrackerView } from '@records/tracker'
import { BoardView, type BoardViewProps } from '../board'
import { SprintBar } from './sprint-bar'
import styles from './tracker-page.module.css'

interface ShownBoardProps extends Omit<BoardViewProps, 'tickets' | 'lanes' | 'closed' | 'onClosed'> {
  readonly view: TrackerView
  readonly onView: (change: Partial<TrackerView>) => void
  readonly onFinish: (sprint: Sprint) => void
}

/** The board of a tracker, or of the sprint that runs in it, with the items that the person looks for. */
export const ShownBoard: FC<ShownBoardProps> = ({ view, onView, onFinish, ...board }) => {
  const { work, today } = board
  const running = work.tracker.details.usesSprints ? work.running : undefined
  const tickets = found(
    work,
    running ? work.work.filter(({ sprintId }) => sprintId === running.id) : work.work,
    view.find
  )
  const isNothingFound = view.find.trim() !== '' && tickets.length === 0
  return (
    <>
      {running && <SprintBar sprint={running} work={work} today={today} onFinish={() => onFinish(running)} />}
      {isNothingFound ? (
        <p role="status" className={styles.none}>
          Nothing here has these words.
        </p>
      ) : (
        <BoardView
          {...board}
          tickets={tickets}
          lanes={view.lanes}
          closed={view.closed}
          onClosed={(closed) => onView({ closed })}
        />
      )}
    </>
  )
}
