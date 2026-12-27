import { type ReactNode, useState } from "react";
import { Label, Radio, RadioGroup } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { TextArea, TextField } from "../../components/Fields";
import type { Colour } from "../../ipc/types/Colour";
import type { CommandError } from "../../ipc/types/CommandError";
import type { Project } from "../../ipc/types/Project";
import type { ProjectDetails } from "../../ipc/types/ProjectDetails";
import { DeleteProject } from "./DeleteProject";
import styles from "./ProjectSettings.module.css";
import { useChangeProject, useCreateProject } from "./queries";
import { Mark } from "../Mark";
import { errorWords } from "../words";

const colours: readonly { readonly id: Colour; readonly name: string }[] = [
  { id: "blue", name: "Blue" },
  { id: "teal", name: "Teal" },
  { id: "green", name: "Green" },
  { id: "gold", name: "Gold" },
  { id: "orange", name: "Orange" },
  { id: "red", name: "Red" },
  { id: "pink", name: "Pink" },
  { id: "purple", name: "Purple" },
];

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

function Form({ details, error, more, onSubmit, ...dialog }: FormProps) {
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

export interface ProjectSettingsProps {
  /** The project as it is now: a save is on its revision. */
  readonly project: Project;
  readonly onDeleted: () => void;
  readonly onClose: () => void;
}

/** What is changed about a project itself, which is seldom: its name, its description, its colour, and that
 * it is there at all. */
export function ProjectSettings({
  project,
  onDeleted,
  onClose,
}: ProjectSettingsProps) {
  const change = useChangeProject();
  const [colour, setColour] = useState(project.colour);
  const [isDeleting, setDeleting] = useState(false);
  const { workspaceId, id, revision } = project;
  return (
    <>
      <Form
        title="Project settings"
        action="Save"
        details={project.details}
        isPending={change.isPending}
        error={change.error}
        onSubmit={(details) =>
          change.mutate(
            { workspaceId, id, revision, details, colour },
            { onSuccess: onClose },
          )
        }
        onClose={onClose}
        more={
          <RadioGroup
            value={colour}
            onChange={(colour) => setColour(colour as Colour)}
            orientation="horizontal"
            className={styles.colour}
          >
            <Label className={styles.label}>Colour</Label>
            <div className={styles.colours}>
              {colours.map(({ id, name }) => (
                <Radio
                  key={id}
                  value={id}
                  aria-label={name}
                  className={styles.choice}
                >
                  <Mark name={project.details.name} colour={id} size="large" />
                </Radio>
              ))}
            </div>
          </RadioGroup>
        }
        apart={
          <div className={styles.danger}>
            <p className={styles.what}>
              Deletes the project and everything in it. This can’t be undone.
            </p>
            <Button
              isDisabled={change.isPending}
              onPress={() => setDeleting(true)}
            >
              Delete project…
            </Button>
          </div>
        }
      />
      {/* Over the settings, so that "Cancel" leads back to what is typed there. */}
      {isDeleting && (
        <DeleteProject
          project={project}
          onDeleted={onDeleted}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
