import type { FC } from 'react'

import type { Announcement } from '@ipc/types/announcement'
import type { AnnouncementsOfPlace } from '@ipc/types/announcements-of-place'
import { useChangeAnnouncement } from '@records/announcement'
import { Form } from './form'

export interface EditAnnouncementProps {
  readonly place: AnnouncementsOfPlace
  /** The announcement as it is now: a save is on its revision. */
  readonly announcement: Announcement
  readonly onClose: () => void
}

/** Changes what an announcement says. */
export const EditAnnouncement: FC<EditAnnouncementProps> = ({
  place,
  announcement: { id, revision, details },
  onClose
}) => {
  const change = useChangeAnnouncement()
  return (
    <Form
      title="Edit announcement"
      action="Save"
      details={details}
      isPending={change.isPending}
      error={change.error}
      onSubmit={(details) => change.mutate({ ...place, id, revision, details }, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}
