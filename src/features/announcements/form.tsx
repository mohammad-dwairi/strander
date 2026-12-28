import { useState } from "react";
import { Dialog, TextArea, TextField } from "../../components/controls";
import type { AnnouncementDetails } from "../../ipc/types/announcement-details";
import type { CommandError } from "../../ipc/types/command-error";
import { errorWords } from "../../records/words";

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

export function Form({
  about,
  details,
  error,
  onSubmit,
  ...dialog
}: FormProps) {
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
