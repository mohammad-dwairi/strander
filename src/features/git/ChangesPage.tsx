import { useMemo, useState } from "react";
import { Button } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import type { DiffRollback } from "../../components/code/codeDiff";
import { DiffView } from "../../components/code/DiffView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CodeFiles } from "../code/codeFiles";
import { FileProblem } from "../code/FilePage";
import { codeTabId, nameOf } from "../code/places";
import { useOpenFile } from "../code/useOpenFile";
import styles from "./Git.module.css";
import { GitError } from "./GitProblem";
import { useCommitted, useGitState } from "./queries";

export interface ChangesPageProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  readonly files: CodeFiles;
  /** Opens the file itself. */
  readonly onOpen: () => void;
}

/**
 * What was changed in a file since the last commit. It is the open file, so a change that is put back here is a step of its
 * text like any other: it is saved on the state that was read, and can be undone here and there.
 */
export function ChangesPage({
  codebase,
  path,
  files,
  onOpen,
}: ChangesPageProps) {
  const id = codeTabId({ codebaseId: codebase.id, path });
  const state = useGitState(codebase);
  const change = state.data?.changes.find((change) => change.path === path);
  const isGone = change?.kind === "removed";
  const { data: before, error: unread } = useCommitted(
    codebase,
    path,
    state.data?.head,
  );
  const file = useOpenFile(
    files,
    codebase,
    path,
    state.data != null && !isGone,
  );
  const text = file?.editor?.text();
  const now = useMemo(() => text?.toString(), [text]);
  /** Whether something was put back here, which can be the last change that there was. */
  const [hasRolledBack, setRolledBack] = useState(false);
  // A file that is not in the last commit has nothing to go back to.
  const canRollBack = before != null && !isGone && file?.canWrite === true;
  const rollback = useMemo<DiffRollback | undefined>(
    () =>
      canRollBack
        ? {
            onRollback(next, seen) {
              setRolledBack(true);
              files.rewrite(id, seen, next);
            },
            onUndo: () => files.undo(id),
            onRedo: () => files.redo(id),
          }
        : undefined,
    [canRollBack, files, id],
  );
  const error =
    state.error ?? unread ?? (isGone || file?.editor ? undefined : file?.error);
  // Before the first commit there is nothing to read.
  const isRead =
    state.data &&
    (before !== undefined || !state.data.head) &&
    (now !== undefined || isGone);
  const isSame = !isGone && now === (before ?? "");
  // Git is asked every two seconds, and the text is newer than what it says.
  const isUnchanged = isSame ? hasRolledBack || !change : !change && !rollback;
  return (
    <article aria-label={`Changes in ${nameOf(path)}`} className={styles.page}>
      {error ? (
        <GitError error={error} />
      ) : (
        isRead &&
        (isUnchanged ? (
          <div className={styles.nothing}>
            <p>This file has no uncommitted changes.</p>
            <div className={styles.choice}>
              <Buttons>
                {hasRolledBack && (
                  <Button onPress={() => files.undo(id)}>Undo rollback</Button>
                )}
                <Button onPress={onOpen}>Open the file</Button>
              </Buttons>
            </div>
          </div>
        ) : (
          <>
            {!isGone && <FileProblem id={id} files={files} />}
            <DiffView
              name={nameOf(path)}
              before={before ?? ""}
              now={isGone ? "" : now!}
              rollback={rollback}
            />
          </>
        ))
      )}
    </article>
  );
}
