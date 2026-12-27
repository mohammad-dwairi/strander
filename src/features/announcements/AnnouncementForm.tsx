import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextArea, TextField } from "../../components/Fields";
import type { Announcement } from "../../ipc/types/Announcement";
import type { AnnouncementDetails } from "../../ipc/types/AnnouncementDetails";
import type { AnnouncementsOfPlace } from "../../ipc/types/AnnouncementsOfPlace";
import type { CommandError } from "../../ipc/types/CommandError";
import { errorWords } from "../words";
import { useChangeAnnouncement, useCreateAnnouncement } from "./queries";

interface FormProps {
  readonly title: string;
  readonly action: string;
  /** What it does, for who writes the first one. */
  readonly about?: string;
  readonly details?: AnnouncementDetails;
  readonly isPending: boolean;
  readonly error: CommandError | null;
  readonly onSubmit: (details: AnnouncementDetails) => void;
  readonly onClose: () => void;
}

function Form({ about, details, error, onSubmit, ...dialog }: FormProps) {
  const [title, setTitle] = useState(details?.title ?? "");
  const [text, setText] = useState(details?.text ?? "");
  return (
    <Dialog
      {...dialog}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => onSubmit({ title: title.trim(), text: text.trim() })}
    >
      {about && <p>{about}</p>}
      <TextField
        label="Title"
        value={title}
        onChange={setTitle}
        validate={(title) =>
          title.trim() ? null : "Give the announcement a title."
        }
        maxLength={120}
        autoFocus
      />
      <TextArea
        label="Text (optional)"
        value={text}
        onChange={setText}
        maxLength={1000}
      />
    </Dialog>
  );
}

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

export interface EditAnnouncementProps {
  readonly place: AnnouncementsOfPlace;
  /** The announcement as it is now: a save is on its revision. */
  readonly announcement: Announcement;
  readonly onClose: () => void;
}

/** Changes what an announcement says. */
export function EditAnnouncement({
  place,
  announcement: { id, revision, details },
  onClose,
}: EditAnnouncementProps) {
  const change = useChangeAnnouncement();
  return (
    <Form
      title="Edit announcement"
      action="Save"
      details={details}
      isPending={change.isPending}
      error={change.error}
      onSubmit={(details) =>
        change.mutate(
          { ...place, id, revision, details },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    />
  );
}
