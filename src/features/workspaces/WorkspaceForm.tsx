import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Workspace } from "../../ipc/types/Workspace";
import { errorWords } from "../words";
import { useChangeWorkspace, useCreateWorkspace } from "./queries";

interface NameProps {
  readonly value: string;
  readonly onChange: (name: string) => void;
}

function Name(props: NameProps) {
  return (
    <TextField
      {...props}
      label="Name"
      validate={(name) => (name.trim() ? null : "Give the workspace a name.")}
      maxLength={80}
      autoFocus
    />
  );
}

export interface NewWorkspaceProps {
  readonly onCreated: (workspace: Workspace) => void;
  readonly onClose: () => void;
}

/** Asks for another workspace, beside Personal. */
export function NewWorkspace({ onCreated, onClose }: NewWorkspaceProps) {
  const [id] = useState(() => newId());
  const [name, setName] = useState("");
  const { mutate, isPending, error } = useCreateWorkspace();
  return (
    <Dialog
      title="New workspace"
      action="Create workspace"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        mutate({ id, name: name.trim() }, { onSuccess: onCreated })
      }
      onClose={onClose}
    >
      <Name value={name} onChange={setName} />
    </Dialog>
  );
}

export interface RenameWorkspaceProps {
  /** The workspace as it is now: a save is on its revision. */
  readonly workspace: Workspace;
  readonly onClose: () => void;
}

/** Changes the name of a workspace. */
export function RenameWorkspace({ workspace, onClose }: RenameWorkspaceProps) {
  const [name, setName] = useState(workspace.name);
  const { mutate, isPending, error } = useChangeWorkspace();
  const { id, revision } = workspace;
  return (
    <Dialog
      title="Rename workspace"
      action="Save"
      isPending={isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        mutate({ id, revision, name: name.trim() }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <Name value={name} onChange={setName} />
    </Dialog>
  );
}
