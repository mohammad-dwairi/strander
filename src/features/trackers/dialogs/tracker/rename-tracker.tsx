import { type FC, useState } from 'react'

import { Dialog, TextField } from '@components/controls'
import { useChangeTracker } from '@records/tracker'
import { errorWords } from '@records/words'
import type { TrackerDialogProps } from '../dialog-props'
import { MOST_NAME } from '../limits'

/** Asks for another name of a tracker. Its key stays, because people wrote it elsewhere. */
export const RenameTracker: FC<TrackerDialogProps> = ({ at, tracker, onClose }) => {
  const [name, setName] = useState(tracker.details.name)
  const change = useChangeTracker()
  return (
    <Dialog
      title="Rename the tracker"
      action="Rename"
      isPending={change.isPending}
      problem={errorWords(change.error)}
      onSubmit={() =>
        change.mutate(
          {
            tracker: at,
            revision: tracker.revision,
            details: { ...tracker.details, name: name.trim() }
          },
          { onSuccess: onClose }
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={(name) => (name.trim() ? null : 'Give the tracker a name.')}
        maxLength={MOST_NAME}
        autoFocus
        isSelectedOnFocus
      />
    </Dialog>
  )
}
