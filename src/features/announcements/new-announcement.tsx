import { useState } from "react";
import { v7 as newId } from "uuid";
import type { AnnouncementsOfPlace } from "../../ipc/types/announcements-of-place";
import { useCreateAnnouncement } from "../../records/announcement";
import { Form } from "./form";

export interface NewAnnouncementProps {
  readonly place: AnnouncementsOfPlace;
  /** The page that it will be on, such as "the home page of Checkout speed". */
  readonly page: string;
  readonly onPosted: () => void;
  readonly onClose: () => void;
}

/** Asks for a new announcement. */
export function NewAnnouncement({
  place,
  page,
  onPosted,
  onClose,
}: NewAnnouncementProps) {
  const [id] = useState(() => newId());
  const create = useCreateAnnouncement();
  return (
    <Form
      title="New announcement"
      action="Post"
      about={`It stays at the top of ${page} until somebody deletes it.`}
      isPending={create.isPending}
      error={create.error}
      onSubmit={(details) =>
        create.mutate({ ...place, id, details }, { onSuccess: onPosted })
      }
      onClose={onClose}
    />
  );
}
