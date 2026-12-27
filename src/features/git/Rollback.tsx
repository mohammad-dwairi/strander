import { Dialog } from "../../components/Dialog";
import type { GitChange } from "../../ipc/types/GitChange";
import { errorWords } from "../words";
import { colourOf } from "./changes";
import styles from "./Git.module.css";
import type { GitTasks } from "./queries";

/** How many files are named. */
const MOST = 8;

export interface RollbackProps {
  readonly changes: readonly GitChange[];
  readonly tasks: GitTasks;
  readonly onClose: () => void;
}

/** Asks before files go back to the last commit, because what was changed in them is lost. */
export function Rollback({ changes, tasks, onClose }: RollbackProps) {
  const isAdded = changes.some(({ kind }) => kind === "added");
  const leave = () => {
    tasks.dismiss();
    onClose();
  };
  return (
    <Dialog
      title={
        changes.length === 1
          ? "Roll back this file?"
          : `Roll back ${changes.length} files?`
      }
      action="Rollback"
      kind="danger"
      isPending={tasks.current !== undefined}
      problem={tasks.failed && errorWords(tasks.failed.error)}
      onSubmit={() =>
        void tasks
          .run({ do: "rollback", paths: changes.map(({ path }) => path) })
          .then((isDone) => isDone && onClose())
      }
      onClose={leave}
    >
      <ul className={styles.named}>
        {changes.slice(0, MOST).map(({ path, kind }) => (
          <li key={path} data-change={colourOf(kind)}>
            {path}
          </li>
        ))}
        {changes.length > MOST && <li>and {changes.length - MOST} more</li>}
      </ul>
      <p>
        Every uncommitted change in {changes.length === 1 ? "it" : "them"} is
        lost. This can’t be undone.
      </p>
      {isAdded && (
        <p>A file that is not in HEAD stays on the disk and is unversioned.</p>
      )}
    </Dialog>
  );
}
