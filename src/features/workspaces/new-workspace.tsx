import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/controls";
import type { Workspace } from "../../ipc/types/workspace";
import { errorWords } from "../../records/words";
import { useCreateWorkspace } from "../../records/workspace";
import { Name } from "./name";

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
