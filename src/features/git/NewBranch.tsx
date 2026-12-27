import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import { errorWords } from "../words";
import type { GitTasks } from "./queries";

export interface NewBranchProps {
  /** What it starts at, in words. */
  readonly from: string;
  /** The hash of the commit that it starts at, unless it is what is checked out. */
  readonly at?: string | null;
  readonly tasks: GitTasks;
  readonly onClose: () => void;
}

/** Asks for the name of a new branch, and goes to it. */
export function NewBranch({ from, at = null, tasks, onClose }: NewBranchProps) {
  const [name, setName] = useState("");
  const leave = () => {
    tasks.dismiss();
    onClose();
  };
  return (
    <Dialog
      title="New branch"
      action="Create branch"
      isPending={tasks.current !== undefined}
      problem={tasks.failed && errorWords(tasks.failed.error)}
      onSubmit={() =>
        void tasks
          .run({ do: "create", name: name.trim().replaceAll(/\s+/g, "-"), at })
          .then((isDone) => isDone && onClose())
      }
      onClose={leave}
    >
      <TextField
        label="Name"
        help={`It starts at ${from}. Uncommitted changes come along.`}
        value={name}
        onChange={setName}
        isRequired
        maxLength={250}
        autoFocus
      />
    </Dialog>
  );
}
