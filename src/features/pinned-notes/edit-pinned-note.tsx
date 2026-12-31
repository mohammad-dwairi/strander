import type { FC } from 'react'

import type { OnePlace } from '@ipc/types/one-place'
import type { PinnedNote } from '@ipc/types/pinned-note'
import { useChangePinnedNote } from '@records/pinned-note'
import { Form } from './form'

export interface EditPinnedNoteProps {
  readonly place: OnePlace
  /** The pinned note as it is now: a save is on its revision. */
  readonly note: PinnedNote
  readonly onClose: () => void
}

/** Changes what a pinned note says. */
export const EditPinnedNote: FC<EditPinnedNoteProps> = ({ place, note: { id, revision, details }, onClose }) => {
  const change = useChangePinnedNote()
  return (
    <Form
      title="Edit pinned note"
      action="Save"
      details={details}
      isPending={change.isPending}
      error={change.error}
      onSubmit={(details) => change.mutate({ ...place, id, revision, details }, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}
