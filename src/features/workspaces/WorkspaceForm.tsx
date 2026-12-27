import { type FormEvent, useState } from "react";
import { v7 as newId } from "uuid";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import { Logo } from "../../components/Logo";
import type { Workspace } from "../../ipc/types/Workspace";
import { errorWords } from "../words";
import { useChangeWorkspace, useCreateWorkspace } from "./queries";
import styles from "./WorkspaceForm.module.css";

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

/** What a new workspace needs, wherever it is asked for. */
function useNewWorkspace(onCreated: (workspace: Workspace) => void) {
  const [id] = useState(() => newId());
  const [name, setName] = useState("");
  const { mutate, isPending, error } = useCreateWorkspace();
  return {
    field: <Name value={name} onChange={setName} />,
    isPending,
    problem: error ? errorWords(error) : undefined,
    submit: () => mutate({ id, name: name.trim() }, { onSuccess: onCreated }),
  };
}

export interface FirstWorkspaceProps {
  readonly onCreated: (workspace: Workspace) => void;
}

/** Where Strander starts when there is no workspace: nothing else can be done before there is one. */
export function FirstWorkspace({ onCreated }: FirstWorkspaceProps) {
  const { field, isPending, problem, submit } = useNewWorkspace(onCreated);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isPending) submit();
  };
  return (
    <form onSubmit={onSubmit} className={styles.first}>
      <Logo />
      <h1 className={styles.title}>Create your workspace</h1>
      <p className={styles.intro}>
        A workspace holds your projects. You can add others later.
      </p>
      {field}
      {problem && <Banner>{problem}</Banner>}
      <Buttons fills>
        <Button kind="primary" type="submit" isPending={isPending}>
          Create workspace
        </Button>
      </Buttons>
    </form>
  );
}

export interface NewWorkspaceProps extends FirstWorkspaceProps {
  readonly onClose: () => void;
}

/** Asks for another workspace. */
export function NewWorkspace({ onCreated, onClose }: NewWorkspaceProps) {
  const { field, isPending, problem, submit } = useNewWorkspace(onCreated);
  return (
    <Dialog
      title="New workspace"
      action="Create workspace"
      isPending={isPending}
      problem={problem}
      onSubmit={submit}
      onClose={onClose}
    >
      {field}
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
