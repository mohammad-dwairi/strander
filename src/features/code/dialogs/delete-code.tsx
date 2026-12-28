import { useState } from "react";
import { Dialog } from "../../../components/controls";
import { nameOf, useDeleteCode } from "../../../records/codebase";
import { errorWords } from "../../../records/words";
import styles from "./code-dialogs.module.css";
import type { CodeTarget, CodeTargetProps } from "./code-target";
import { MOST } from "./problem-of";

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
