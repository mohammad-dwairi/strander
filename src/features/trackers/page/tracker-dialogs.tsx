import type { FC } from 'react'

import type { Sprint } from '@ipc/types/sprint'
import type { TrackerAt } from '@ipc/types/tracker-at'
import type { TrackerView, Work } from '@records/tracker'
import type { SprintAsk } from '../backlog'
import { DeleteSprint, DeleteTracker, FinishSprint, RenameTracker, SprintForm } from '../dialogs'

/** What the person is asked about a tracker or one of its sprints. */
export type Ask = { readonly do: 'rename' | 'delete' } | { readonly do: SprintAsk; readonly sprint: Sprint }

export interface TrackerDialogsProps {
  readonly at: TrackerAt
  readonly work: Work
  readonly today: string
  readonly ask: Ask
  readonly onShow: (shows: TrackerView['shows']) => void
  readonly onDeleted: () => void
  readonly onClose: () => void
}

/** The dialog that is open over a tracker. */
export const TrackerDialogs: FC<TrackerDialogsProps> = ({ at, work, today, ask, onShow, onDeleted, onClose }) => (
  <>
    {ask.do === 'rename' && <RenameTracker at={at} tracker={work.tracker} onClose={onClose} />}
    {ask.do === 'delete' && !('sprint' in ask) && (
      <DeleteTracker at={at} tracker={work.tracker} onDeleted={onDeleted} onClose={onClose} />
    )}
    {'sprint' in ask && (
      <>
        {(ask.do === 'edit' || ask.do === 'start') && (
          <SprintForm
            at={at}
            sprint={ask.sprint}
            today={today}
            isStart={ask.do === 'start'}
            onDone={() => {
              onClose()
              if (ask.do === 'start') {
                onShow('board')
              }
            }}
            onClose={onClose}
          />
        )}
        {ask.do === 'finish' && (
          <FinishSprint
            at={at}
            sprint={ask.sprint}
            work={work}
            onDone={() => {
              onClose()
              onShow('lists')
            }}
            onClose={onClose}
          />
        )}
        {ask.do === 'delete' && <DeleteSprint at={at} sprint={ask.sprint} onDone={onClose} onClose={onClose} />}
      </>
    )}
  </>
)
