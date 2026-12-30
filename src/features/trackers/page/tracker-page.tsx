import { type FC, type ReactNode, useState } from 'react'
import { v7 as newId } from 'uuid'

import { Banner } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import type { TrackerAt } from '@ipc/types/tracker-at'
import type { LinkedPulls } from '@records/pull-request'
import { dayOf } from '@records/reminder'
import {
  isBoard,
  type TicketTask,
  type TrackerView,
  useChangeTracker,
  useRenameColumn,
  useSprintTask,
  useTicketTask,
  type Work
} from '@records/tracker'
import { errorWords } from '@records/words'
import { BacklogView } from '../backlog'
import { NoSprint } from './no-sprint'
import { ShownBoard } from './shown-board'
import { startOf } from './start-of'
import { type Ask, TrackerDialogs } from './tracker-dialogs'
import { TrackerHeader } from './tracker-header'
import styles from './tracker-page.module.css'

export interface TrackerPageProps {
  readonly at: TrackerAt
  readonly work: Work
  readonly view: TrackerView
  readonly onView: (change: Partial<TrackerView>) => void
  readonly now: Date
  readonly onOpenTab: (ticketId: string) => void
  /** Opens the tracker in another window too. */
  readonly onOpenWindow: () => void
  /** Asks for a new item, which starts with these. */
  readonly onNew: (properties: readonly TicketProperty[]) => void
  readonly onDelete: (ticket: TicketSummary) => void
  readonly onDeleted: () => void
  /** What pins it to a home page. */
  readonly pins: ReactNode
  readonly pulls: LinkedPulls
}

/** A tracker: its board, or its lists, with what is above both. */
export const TrackerPage: FC<TrackerPageProps> = ({
  at,
  work,
  view: asked,
  onView,
  now,
  onOpenTab,
  onOpenWindow,
  onNew,
  onDelete,
  onDeleted,
  pins,
  pulls
}) => {
  const { tracker, running } = work
  const { usesSprints } = tracker.details
  const today = dayOf(now)
  const hasItems = work.work.length > 0
  // There is nothing to look for and to part before the first item.
  const view: TrackerView = hasItems ? asked : { ...asked, find: '', lanes: 'none' }
  const showsBoard = isBoard(view, work)
  const [ask, setAsk] = useState<Ask>()
  const [isRenaming, setRenaming] = useState(false)
  const [addingTo, setAddingTo] = useState<string>()
  const task = useTicketTask(at)
  const sprintTask = useSprintTask(at)
  const change = useChangeTracker()
  const rename = useRenameColumn()
  const error = task.error ?? sprintTask.error ?? change.error ?? rename.error
  const show = (shows: TrackerView['shows']) => {
    setRenaming(false)
    setAddingTo(undefined)
    onView({ shows })
  }

  const shared = {
    work,
    today,
    openId: view.besideId,
    onTask: (id: string, what: TicketTask) => task.mutate({ id, ...what }),
    onCreate: (title: string, properties: readonly TicketProperty[]) =>
      task
        .mutateAsync({
          id: newId(),
          do: 'create',
          start: { kind: 'task', title, partOf: null },
          properties
        })
        .then(
          () => true,
          () => false
        ),
    onOpen: (id: string) => onView({ besideId: id }),
    onOpenTab,
    onDelete
  }
  const hasBoard = !usesSprints || running !== undefined

  return (
    <div className={styles.page}>
      <TrackerHeader
        details={tracker.details}
        view={view}
        onView={onView}
        showsBoard={showsBoard}
        hasBoard={hasBoard}
        hasItems={hasItems}
        onShow={show}
        onNew={() => onNew(startOf(work, view))}
        onSwitchSprints={() => {
          change.mutate({
            tracker: at,
            revision: tracker.revision,
            details: { ...tracker.details, usesSprints: !usesSprints }
          })
          onView({ shows: undefined })
        }}
        onRenameColumns={() => {
          show('board')
          setRenaming(true)
        }}
        onRename={() => setAsk({ do: 'rename' })}
        onOpenWindow={onOpenWindow}
        onDelete={() => setAsk({ do: 'delete' })}
        pins={pins}
      />
      {error && (
        <div className={styles.failure}>
          <Banner>{errorWords(error)}</Banner>
        </div>
      )}
      {showsBoard && !hasBoard && <NoSprint onOpenBacklog={() => show('lists')} />}
      {showsBoard && hasBoard && (
        <ShownBoard
          {...shared}
          view={view}
          onView={onView}
          pulls={pulls}
          isRenaming={isRenaming}
          onRenamed={() => setRenaming(false)}
          onRename={(id, name) => rename.mutate({ tracker: at, id, name })}
          onFinish={(sprint) => setAsk({ do: 'finish', sprint })}
        />
      )}
      {!showsBoard && (
        <BacklogView
          {...shared}
          find={view.find}
          addingTo={addingTo}
          onAddingTo={setAddingTo}
          onSprint={(what, sprint) => setAsk({ do: what, sprint })}
          onPlan={() =>
            sprintTask.mutate({
              id: newId(),
              do: 'create',
              details: { goal: '', days: null }
            })
          }
        />
      )}
      {ask && (
        <TrackerDialogs
          at={at}
          work={work}
          today={today}
          ask={ask}
          onShow={show}
          onDeleted={onDeleted}
          onClose={() => setAsk(undefined)}
        />
      )}
    </div>
  )
}
