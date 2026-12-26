import { Dialog } from "../../components/Dialog";
import type { Project } from "../../ipc/types/Project";
import { useDeleteProject } from "./queries";
import { errorWords } from "../words";

export interface DeleteProjectProps {
  readonly project: Project;
  readonly onDeleted: () => void;
  readonly onClose: () => void;
}

/** Asks before a project goes for good. */
export function DeleteProject({
  project,
  onDeleted,
  onClose,
}: DeleteProjectProps) {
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
      <p>The project and its plans and documents are deleted for good.</p>
    </Dialog>
  );
}
