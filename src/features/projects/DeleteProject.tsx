import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Project } from "../../ipc/types/Project";
import { useDeleteProject } from "./queries";
import { errorWords } from "../words";

export interface DeleteProjectProps {
  readonly project: Project;
  readonly onDeleted: () => void;
  readonly onClose: () => void;
}

/** A name as a person reads it: blanks beside each other look like one, and a letter can be stored in two ways. */
const asRead = (name: string) => name.normalize().replace(/\s+/g, " ").trim();

/** Asks for the name of a project before it goes for good, with all that is in it. */
export function DeleteProject({
  project,
  onDeleted,
  onClose,
}: DeleteProjectProps) {
  const [typed, setTyped] = useState("");
  const remove = useDeleteProject();
  const { workspaceId, id, revision, details } = project;
  const reason =
    remove.error?.code === "project.changed"
      ? "This project changed after you opened it. Delete it again if you still want to."
      : remove.error && errorWords(remove.error);
  return (
    <Dialog
      title={`Delete “${details.name}”?`}
      action="Delete project"
      kind="danger"
      isPending={remove.isPending}
      problem={reason ?? undefined}
      onSubmit={() =>
        remove.mutate({ workspaceId, id, revision }, { onSuccess: onDeleted })
      }
      onClose={onClose}
    >
      <p>
        Everything in this project is deleted: its plans, its documents, its
        canvases, its folders and its trackers with all that is in them. The
        code that is linked to it stays on your Mac. This can’t be undone.
      </p>
      <TextField
        label={`Type “${details.name}” to delete it`}
        value={typed}
        onChange={setTyped}
        validate={(typed) =>
          asRead(typed) === asRead(details.name)
            ? null
            : "This is not the name of the project."
        }
        autoFocus
      />
    </Dialog>
  );
}
