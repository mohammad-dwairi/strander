import { useState } from "react";
import { Checkbox } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { NumberField, TextField } from "../../components/Fields";
import type { CommandError } from "../../ipc/types/CommandError";
import type { Project } from "../../ipc/types/Project";
import type { ProjectDetails } from "../../ipc/types/ProjectDetails";
import styles from "./ProjectForm.module.css";
import { useChangeProject, useCreateProject } from "./queries";
import { errorWords } from "./words";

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
const number = (value: number) =>
  Number.isNaN(value) ? "Add a number." : null;
/** The largest number either way that the core takes. */
const largest = 1e12;

function Form({ details, error, onSubmit, ...dialog }: FormProps) {
  const measure = details?.goal.measure;
  const [name, setName] = useState(details?.name ?? "");
  const [statement, setStatement] = useState(details?.goal.statement ?? "");
  const [isMeasured, setMeasured] = useState(Boolean(measure));
  const [start, setStart] = useState(measure?.start ?? 0);
  const [current, setCurrent] = useState(measure?.current ?? 0);
  const [target, setTarget] = useState(measure?.target ?? NaN);
  const [unit, setUnit] = useState(measure?.unit ?? "");
  const range = { minValue: -largest, maxValue: largest };
  return (
    <Dialog
      {...dialog}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          goal: {
            statement: statement.trim(),
            measure: isMeasured
              ? { start, current, target, unit: unit.trim() || null }
              : null,
          },
        })
      }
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
        value={statement}
        onChange={setStatement}
        validate={required("Every project has one goal. Write it here.")}
        maxLength={200}
      />
      <Checkbox
        isSelected={isMeasured}
        onChange={setMeasured}
        className={styles.check}
      >
        <span aria-hidden className={styles.box} />
        Track the goal with a number
      </Checkbox>
      {isMeasured && (
        <div className={styles.measure}>
          <NumberField
            label="Started at"
            value={start}
            onChange={setStart}
            validate={number}
            {...range}
          />
          <NumberField
            label="Now at"
            value={current}
            onChange={setCurrent}
            validate={number}
            {...range}
          />
          <NumberField
            label="Target"
            value={target}
            onChange={setTarget}
            validate={(value) =>
              value === start
                ? "The target is where it started."
                : number(value)
            }
            {...range}
          />
          <TextField
            label="Unit"
            placeholder="ms, steps, pages"
            value={unit}
            onChange={setUnit}
            maxLength={40}
          />
        </div>
      )}
    </Dialog>
  );
}

export interface NewProjectProps {
  readonly onCreated: (project: Project) => void;
  readonly onClose: () => void;
}

/** Asks for a new project and its goal. */
export function NewProject({ onCreated, onClose }: NewProjectProps) {
  const [id] = useState(() => newId());
  const create = useCreateProject();
  return (
    <Form
      title="New project"
      action="Create project"
      isPending={create.isPending}
      error={create.error}
      onSubmit={(details) =>
        create.mutate({ id, details }, { onSuccess: onCreated })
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

/** Changes the name, the goal and how it is measured. */
export function EditProject({ project, onClose }: EditProjectProps) {
  const change = useChangeProject();
  const { id, revision } = project;
  return (
    <Form
      title="Edit project"
      action="Save"
      details={project.details}
      isPending={change.isPending}
      error={change.error}
      onSubmit={(details) =>
        change.mutate({ id, revision, details }, { onSuccess: onClose })
      }
      onClose={onClose}
    />
  );
}
