import { Button } from "../../components/Button";
import { DiffView } from "../../components/code/DiffView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { nameOf } from "../code/places";
import styles from "./Git.module.css";
import { GitError } from "./GitProblem";
import { useCommitted, useFileNow, useGitState } from "./queries";

export interface ChangesPageProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  /** Opens the file itself. */
  readonly onOpen: () => void;
}

/** What was changed in a file since the last commit, as the disk has it by now. */
export function ChangesPage({ codebase, path, onOpen }: ChangesPageProps) {
  const state = useGitState(codebase);
  const change = state.data?.changes.find((change) => change.path === path);
  const isGone = change?.kind === "removed";
  const before = useCommitted(codebase, path, state.data?.head);
  const now = useFileNow(codebase, path, state.data != null && !isGone);
  const error = state.error ?? before.error ?? now.error;
  // Before the first commit there is nothing to read.
  const isRead =
    state.data &&
    (before.data !== undefined || !state.data.head) &&
    (now.data !== undefined || isGone);
  return (
    <article aria-label={`Changes in ${nameOf(path)}`} className={styles.page}>
      {error ? (
        <GitError error={error} />
      ) : (
        isRead &&
        (change ? (
          <DiffView
            name={nameOf(path)}
            before={before.data ?? ""}
            now={isGone ? "" : (now.data ?? "")}
          />
        ) : (
          <div className={styles.nothing}>
            <p>Nothing has changed in this file since the last commit.</p>
            <Button onPress={onOpen}>Open the file</Button>
          </div>
        ))
      )}
    </article>
  );
}
