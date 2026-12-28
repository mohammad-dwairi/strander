import { type ReactNode, useState } from "react";
import { Dialog, TextArea, TextField } from "../../../components/controls";
import type { CommandError } from "../../../ipc/types/command-error";
import type { ProjectDetails } from "../../../ipc/types/project-details";
import { errorWords } from "../../../records/words";

interface FormProps {
  readonly title: string;
  readonly action: string;
  readonly details?: ProjectDetails;
  readonly isPending: boolean;
  readonly error: CommandError | null;
  /** What else is asked, after the description. */
  readonly more?: ReactNode;
  readonly apart?: ReactNode;
  readonly onSubmit: (details: ProjectDetails) => void;
  readonly onClose: () => void;
}

export function Form({ details, error, more, onSubmit, ...dialog }: FormProps) {
  const [name, setName] = useState(details?.name ?? "");
  const [description, setDescription] = useState(details?.description ?? "");
  return (
    <Dialog
      {...dialog}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        onSubmit({ name: name.trim(), description: description.trim() })
      }
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={(name) => (name.trim() ? null : "Give the project a name.")}
        maxLength={80}
        autoFocus
      />
      <TextArea
        label="Description (optional)"
        placeholder="What is this project about?"
        value={description}
        onChange={setDescription}
        maxLength={2000}
      />
      {more}
    </Dialog>
  );
}
