import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { CommandError } from "../../ipc/types/CommandError";
import type { Project } from "../../ipc/types/Project";
import type { ProjectDetails } from "../../ipc/types/ProjectDetails";
import { useChangeProject, useCreateProject } from "./queries";
import { errorWords } from "../words";

interface FormProps {
  readonly title: string;
  readonly action: string;
  readonly details?: ProjectDetails;
  readonly isPending: boolean;
  readonly error: CommandError | null;
  readonly onSubmit: (details: ProjectDetails) => void;
  readonly onClose: () => void;
}

const required = (what: string) => (value: string) =>
  value.trim() ? null : what;

function Form({ details, error, onSubmit, ...dialog }: FormProps) {
  const [name, setName] = useState(details?.name ?? "");
  const [goal, setGoal] = useState(details?.goal ?? "");
  return (
    <Dialog
      {...dialog}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => onSubmit({ name: name.trim(), goal: goal.trim() })}
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={required("Give the project a name.")}
        maxLength={80}
        autoFocus
      />
      <TextField
        label="Goal"
        help="One sentence that says when the project is done."
        value={goal}
        onChange={setGoal}
        validate={required("Every project has one goal. Write it here.")}
        maxLength={200}
      />
    </Dialog>
  );
}

export interface NewProjectProps {
  readonly workspaceId: string;
  readonly onCreated: (project: Project) => void;
  readonly onClose: () => void;
}

/** Asks for a new project and its goal. */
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

export interface EditProjectProps {
  /** The project as it is now: a save is on its revision. */
  readonly project: Project;
  readonly onClose: () => void;
}

/** Changes the name and the goal. */
export function EditProject({ project, onClose }: EditProjectProps) {
  const change = useChangeProject();
  const { workspaceId, id, revision } = project;
  return (
    <Form
      title="Edit project"
      action="Save"
      details={project.details}
      isPending={change.isPending}
      error={change.error}
      onSubmit={(details) =>
        change.mutate(
          { workspaceId, id, revision, details },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    />
  );
}
