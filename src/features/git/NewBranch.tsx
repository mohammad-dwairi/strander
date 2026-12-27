import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import { errorWords } from "../words";
import type { GitTasks } from "./queries";

export interface NewBranchProps {
  /** What is checked out, where it starts. */
  readonly from: string;
  readonly tasks: GitTasks;
  readonly onClose: () => void;
}

/** Asks for the name of a new branch, and goes to it. */
export function NewBranch({ from, tasks, onClose }: NewBranchProps) {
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
          .run({ do: "create", name: name.trim().replaceAll(/\s+/g, "-") })
          .then((isDone) => isDone && onClose())
      }
      onClose={leave}
    >
      <TextField
        label="Name"
        help={`It starts at ${from}. What is not committed comes along.`}
        value={name}
        onChange={setName}
        isRequired
        maxLength={250}
        autoFocus
      />
    </Dialog>
  );
}
