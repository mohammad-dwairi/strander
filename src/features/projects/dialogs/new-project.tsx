import { useState } from "react";
import { v7 as newId } from "uuid";
import type { Project } from "../../../ipc/types/project";
import { useCreateProject } from "../../../records/project";
import { Form } from "./form";

export interface NewProjectProps {
  readonly workspaceId: string;
  readonly onCreated: (project: Project) => void;
  readonly onClose: () => void;
}

/** Asks for a new project. */
export function NewProject({
  workspaceId,
  onCreated,
  onClose,
}: NewProjectProps) {
  const [id] = useState(() => newId());
  const create = useCreateProject();
  return (
    <Form
      title="New project"
      action="Create project"
      isPending={create.isPending}
      error={create.error}
      onSubmit={(details) =>
        create.mutate({ workspaceId, id, details }, { onSuccess: onCreated })
      }
      onClose={onClose}
    />
  );
}
