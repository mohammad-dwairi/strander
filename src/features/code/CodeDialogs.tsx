import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CodebasesOfProject } from "../../ipc/types/CodebasesOfProject";
import { errorWords } from "../words";
import type { CodeFiles } from "./codeFiles";
import styles from "./CodeDialogs.module.css";
import { codebaseName, nameOf, renamedPath } from "./places";
import {
  useCreateCode,
  useDeleteCode,
  useLinkCodebase,
  useRenameCode,
  useUnlinkCodebase,
} from "./queries";

export interface LinkCodebaseProps {
  readonly place: CodebasesOfProject;
  readonly onLinked: (codebase: Codebase) => void;
  readonly onClose: () => void;
}

/** Says what a link allows, and then lets the person choose the folder in the dialog of the system. */
export function LinkCodebase({ place, onLinked, onClose }: LinkCodebaseProps) {
  const [id] = useState(() => newId());
  const link = useLinkCodebase();
  return (
    <Dialog
      title="Link a codebase"
      action="Choose folder…"
      isPending={link.isPending}
      problem={link.error ? errorWords(link.error) : undefined}
      onSubmit={() =>
        link.mutate(
          { ...place, id },
          {
            // Whoever leaves the dialog of the system has changed their mind.
            onSuccess: (linked) => (linked ? onLinked(linked) : onClose()),
          },
        )
      }
      onClose={onClose}
    >
      <p>
        Choose the folder of your code. Strander can read and change the files
        in it, and nothing beside it. If the folder has Git, Strander runs Git
        there too.
      </p>
      <p>
        A folder can hold settings that start programs, so link only one that
        you trust.
      </p>
    </Dialog>
  );
}

export interface UnlinkCodebaseProps {
  readonly place: CodebasesOfProject;
  readonly codebase: Codebase;
  readonly onUnlinked: () => void;
  readonly onClose: () => void;
}

/** Asks before a codebase is taken out of its project. */
export function UnlinkCodebase({
  place,
  codebase,
  onUnlinked,
  onClose,
}: UnlinkCodebaseProps) {
  const unlink = useUnlinkCodebase();
  return (
    <Dialog
      title={`Unlink “${codebaseName(codebase)}”?`}
      action="Unlink codebase"
      isPending={unlink.isPending}
      problem={unlink.error ? errorWords(unlink.error) : undefined}
      onSubmit={() =>
        unlink.mutate({ ...place, id: codebase.id }, { onSuccess: onUnlinked })
      }
      onClose={onClose}
    >
      <p>
        This project no longer shows it. The folder and its files stay as they
        are, and you can link it again.
      </p>
      {codebase.pullRequestsOf && (
        <p>
          What you wrote in reviews of its pull requests and did not send is
          deleted, and so are the links from your trackers to them. This can’t
          be undone.
        </p>
      )}
    </Dialog>
  );
}

/** Where a new file or a new folder goes. */
export interface NewCodePlace {
  /** The way of the folder that it goes into, which is empty for the codebase itself. */
  readonly folder: string;
  readonly isFolder: boolean;
}

export interface NewCodeProps extends NewCodePlace {
  readonly place: CodebaseOfProject;
  readonly codebase: Codebase;
  /** Called with the way of what is there now. */
  readonly onCreated: (path: string) => void;
  readonly onClose: () => void;
}

/** Asks for the name of a new file or folder of a codebase. A name with slashes creates the folders on its way too. */
export function NewCode({
  place,
  codebase,
  folder,
  isFolder,
  onCreated,
  onClose,
}: NewCodeProps) {
  const [name, setName] = useState("");
  const create = useCreateCode();
  const what = isFolder ? "folder" : "file";
  const path = (folder && `${folder}/`) + name.trim();
  return (
    <Dialog
      title={`New ${what} in “${folder ? nameOf(folder) : codebaseName(codebase)}”`}
      action={`Create ${what}`}
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate(
          { codebase: place, path, isFolder },
          { onSuccess: () => onCreated(path) },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        help={`With slashes it creates folders too, such as ${isFolder ? "docs/api" : "docs/notes.md"}.`}
        value={name}
        onChange={setName}
        validate={(name) => problemOf(name.trim(), what)}
        maxLength={1000}
        autoFocus
        autoCorrect="off"
        spellCheck="false"
      />
    </Dialog>
  );
}

/** A file or a folder of a codebase that the person does something to. */
export interface CodeTarget {
  readonly path: string;
  readonly isFolder: boolean;
}

interface CodeTargetProps {
  readonly place: CodebaseOfProject;
  readonly files: CodeFiles;
  readonly onClose: () => void;
}

export interface RenameCodeProps extends CodeTargetProps, CodeTarget {
  /** Called with the way that it has now. */
  readonly onRenamed: (path: string) => void;
}

/** Asks for another name for a file or a folder, which stays where it is. */
export function RenameCode({
  place,
  files,
  path,
  isFolder,
  onRenamed,
  onClose,
}: RenameCodeProps) {
  const before = nameOf(path);
  const [name, setName] = useState(before);
  const rename = useRenameCode(files);
  const what = isFolder ? "folder" : "file";
  const next = name.trim();
  return (
    <Dialog
      title={`Rename “${before}”`}
      action={`Rename ${what}`}
      isPending={rename.isPending}
      problem={rename.error ? errorWords(rename.error) : undefined}
      onSubmit={() =>
        next === before
          ? onClose()
          : rename.mutate(
              { codebase: place, path, name: next },
              { onSuccess: () => onRenamed(renamedPath(path, next)) },
            )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        help="Links to it in your plans and documents keep the old name. Code that names it stays as it is too."
        value={name}
        onChange={setName}
        validate={(name) =>
          name.includes("/")
            ? "A name has no slash."
            : problemOf(name.trim(), what)
        }
        maxLength={255}
        autoFocus
        autoCorrect="off"
        spellCheck="false"
      />
    </Dialog>
  );
}

/** How many files are named. */
const MOST = 8;

export interface DeleteCodeProps extends CodeTargetProps {
  readonly targets: readonly CodeTarget[];
  /** Called with the ways of what went to the Trash, also when others did not. */
  readonly onDeleted: (paths: readonly string[]) => void;
}

/** Asks before files and folders go to the Trash. */
export function DeleteCode({
  place,
  files,
  targets,
  onDeleted,
  onClose,
}: DeleteCodeProps) {
  const [left, setLeft] = useState(targets);
  const remove = useDeleteCode(files);
  const error = remove.error ?? remove.data?.error;
  const [first] = left;
  const isOne = left.length === 1;
  const hasFolder = left.some(({ isFolder }) => isFolder);
  return (
    <Dialog
      title={
        isOne
          ? `Move “${nameOf(first.path)}” to the Trash?`
          : `Move ${left.length} items to the Trash?`
      }
      action="Move to Trash"
      kind="danger"
      startsAtAction
      isPending={remove.isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        remove.mutate(
          { codebase: place, paths: left.map(({ path }) => path) },
          {
            onSuccess: ({ gone, error }) => {
              setLeft(left.filter(({ path }) => !gone.includes(path)));
              if (gone.length > 0) onDeleted(gone);
              if (!error) onClose();
            },
          },
        )
      }
      onClose={onClose}
    >
      <ul className={styles.named}>
        {left.slice(0, MOST).map(({ path, isFolder }) => (
          <li key={path}>{isFolder ? `${path}/` : path}</li>
        ))}
        {left.length > MOST && <li>and {left.length - MOST} more</li>}
      </ul>
      <p>
        {hasFolder && "A folder goes with everything in it. "}
        You can put {isOne ? "it" : "them"} back from the Trash of your Mac.
      </p>
    </Dialog>
  );
}

/** Why something in a codebase cannot have that name, as the core sees it too. */
function problemOf(name: string, what: string) {
  if (!name) return `Give the ${what} a name.`;
  const steps = name.split("/");
  if (steps.includes("")) return "Write a name before and after each slash.";
  if (steps.some((step) => step === "." || step === ".."))
    return "“.” and “..” are no names.";
  if (steps.some((step) => step.toLowerCase() === ".git"))
    return "Only Git itself creates “.git”.";
  return null;
}
