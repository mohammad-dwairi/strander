import { useState } from "react";
import { Dialog } from "../../components/controls";
import type { Workspace } from "../../ipc/types/workspace";
import { errorWords } from "../../records/words";
import { useChangeWorkspace } from "../../records/workspace";
import { Name } from "./name";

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
