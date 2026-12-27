import { useState } from "react";
import { Banner } from "../../components/Banner";
import { Dialog } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { MenuItem, MoreMenu } from "../../components/Menu";
import type { Announcement } from "../../ipc/types/Announcement";
import type { AnnouncementsOfPlace } from "../../ipc/types/AnnouncementsOfPlace";
import { errorWords, exactMoment, momentWords } from "../words";
import { EditAnnouncement } from "./AnnouncementForm";
import styles from "./Announcements.module.css";
import { useAnnouncements, useDeleteAnnouncement } from "./queries";

export interface AnnouncementsProps extends AnnouncementsOfPlace {
  readonly now: Date;
}

/**
 * What everybody should see first, at the top of a home page: that of a project, or Home without
 * one. Nothing is drawn where there is none.
 */
export function Announcements({
  workspaceId,
  projectId,
  now,
}: AnnouncementsProps) {
  const place = { workspaceId, projectId };
  const { data: announcements = [], error, refetch } = useAnnouncements(place);
  const [task, setTask] = useState<{ do: "edit" | "delete"; id: string }>();
  const chosen = announcements.find(({ id }) => id === task?.id);
  const close = () => setTask(undefined);
  if (error)
    return <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>;
  if (announcements.length === 0) return null;
  return (
    <section aria-label="Announcements" className={styles.section}>
      <ul className={styles.notes}>
        {announcements.map((announcement) => {
          const { id, details, authorApp, createdAt, updatedAt } = announcement;
          return (
            <li key={id} className={styles.note}>
              <span className={styles.sign}>
                <Icon name="announcement" />
              </span>
              <div className={styles.words}>
                <div className={styles.head}>
                  <h2 className={`selectable ${styles.title}`}>
                    {details.title}
                  </h2>
                  <MoreMenu>
                    <MenuItem
                      icon={<Icon name="pencil" />}
                      name="Edit…"
                      onAction={() => setTask({ do: "edit", id })}
                    />
                    <MenuItem
                      icon={<Icon name="trash" />}
                      name="Delete…"
                      onAction={() => setTask({ do: "delete", id })}
                    />
                  </MoreMenu>
                </div>
                {details.text && (
                  <p className={`selectable ${styles.text}`}>{details.text}</p>
                )}
                <p className={styles.by}>
                  {authorApp ?? "You"} ·{" "}
                  <time dateTime={createdAt} title={exactMoment(createdAt)}>
                    {momentWords(createdAt, now)}
                  </time>
                  {updatedAt !== createdAt && " · edited"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {task?.do === "edit" && chosen && (
        <EditAnnouncement place={place} announcement={chosen} onClose={close} />
      )}
      {task?.do === "delete" && chosen && (
        <DeleteAnnouncement
          place={place}
          announcement={chosen}
          onClose={close}
        />
      )}
    </section>
  );
}

interface DeleteAnnouncementProps {
  readonly place: AnnouncementsOfPlace;
  readonly announcement: Announcement;
  readonly onClose: () => void;
}

/** Asks before an announcement goes for good. */
function DeleteAnnouncement({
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
