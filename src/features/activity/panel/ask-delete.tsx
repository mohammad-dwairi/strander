import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { Activity } from '@ipc/types/activity'
import { deletedByUndo } from '@records/activity'

interface AskDeleteProps {
  readonly activity: Activity
  readonly onDelete: () => void
  readonly onClose: () => void
}

/** Asks before something is undone that goes for good with it. */
export const AskDelete: FC<AskDeleteProps> = ({ activity: { app, place }, activity, onDelete, onClose }) => (
  <Dialog
    title={`Delete ${deletedByUndo(activity)}?`}
    action="Delete it"
    kind="danger"
    onSubmit={onDelete}
    onClose={onClose}
  >
    <p>
      {place.in === 'folder'
        ? `To undo what ${app} did, the folder is deleted. What is in it stays, where the folder was.`
        : `To undo what ${app} did, it is deleted with everything in it.`}{' '}
      This can’t be undone.
    </p>
  </Dialog>
)
