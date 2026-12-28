import { useState } from "react";
import { Dialog, TextField } from "../../../components/controls";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { codebaseName, nameOf, useCreateCode } from "../../../records/codebase";
import { errorWords } from "../../../records/words";
import type { NewCodePlace } from "./code-target";
import { problemOf } from "./problem-of";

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
