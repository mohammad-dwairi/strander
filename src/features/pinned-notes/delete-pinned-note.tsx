import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { PinnedNote } from '@ipc/types/pinned-note'
import type { PinnedNotesOfPlace } from '@ipc/types/pinned-notes-of-place'
import { useDeletePinnedNote } from '@records/pinned-note'
import { errorWords } from '@records/words'

interface DeletePinnedNoteProps {
  readonly place: PinnedNotesOfPlace
  readonly note: PinnedNote
  readonly onClose: () => void
}

/** Asks before a pinned note goes for good. */
export const DeletePinnedNote: FC<DeletePinnedNoteProps> = ({ place, note: { id, revision, details }, onClose }) => {
  const remove = useDeletePinnedNote()
  const reason =
    remove.error?.code === 'pinned-note.changed'
      ? 'This pinned note changed after you opened it. Delete it again if you still want to.'
      : remove.error && errorWords(remove.error)
  return (
    <Dialog
      title={`Delete “${details.title}”?`}
      action="Delete pinned note"
      kind="danger"
      isPending={remove.isPending}
      problem={reason ?? undefined}
      onSubmit={() => remove.mutate({ ...place, id, revision }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>The pinned note is deleted. This can’t be undone.</p>
    </Dialog>
  )
}
