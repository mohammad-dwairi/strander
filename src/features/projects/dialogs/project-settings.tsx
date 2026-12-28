import { useState } from "react";
import { Label, Radio, RadioGroup } from "react-aria-components";
import { Button } from "../../../components/controls";
import type { Colour } from "../../../ipc/types/colour";
import type { Project } from "../../../ipc/types/project";
import { Mark, useChangeProject } from "../../../records/project";
import { DeleteProject } from "./delete-project";
import { Form } from "./form";
import styles from "./project-settings.module.css";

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
            <Label className={styles.label}>Color</Label>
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
