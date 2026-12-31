import type { FC } from 'react'

import { Dialog } from '@components/controls'
import { useDeleteTracker } from '@records/tracker'
import { errorWords } from '@records/words'
import type { TrackerDialogProps } from '../dialog-props'

/** Asks before a tracker goes for good with everything in it. */
export const DeleteTracker: FC<TrackerDialogProps & { readonly onDeleted: () => void }> = ({
  at,
  tracker,
  onDeleted,
  onClose
}) => {
  const remove = useDeleteTracker()
  return (
    <Dialog
      title={`Delete “${tracker.details.name}”?`}
      action="Delete tracker"
      kind="danger"
      isPending={remove.isPending}
      problem={errorWords(remove.error)}
      onSubmit={() => remove.mutate({ tracker: at, revision: tracker.revision }, { onSuccess: onDeleted })}
      onClose={onClose}
    >
      <p>
        The tracker is deleted with all of its items, their comments and files, and its sprints. The documents and
        canvases that they are linked to stay. This can’t be undone.
      </p>
    </Dialog>
  )
}
