import { Dialog } from "../../components/controls";
import type { Announcement } from "../../ipc/types/announcement";
import type { AnnouncementsOfPlace } from "../../ipc/types/announcements-of-place";
import { useDeleteAnnouncement } from "../../records/announcement";
import { errorWords } from "../../records/words";

interface DeleteAnnouncementProps {
  readonly place: AnnouncementsOfPlace;
  readonly announcement: Announcement;
  readonly onClose: () => void;
}

/** Asks before an announcement goes for good. */
export function DeleteAnnouncement({
  place,
  announcement: { id, revision, details },
  onClose,
}: DeleteAnnouncementProps) {
  const remove = useDeleteAnnouncement();
  const reason =
    remove.error?.code === "announcement.changed"
      ? "This announcement changed after you opened it. Delete it again if you still want to."
      : remove.error && errorWords(remove.error);
  return (
    <Dialog
      title={`Delete “${details.title}”?`}
      action="Delete announcement"
      kind="danger"
      isPending={remove.isPending}
      problem={reason ?? undefined}
      onSubmit={() =>
        remove.mutate({ ...place, id, revision }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <p>The announcement is deleted. This can’t be undone.</p>
    </Dialog>
  );
}
