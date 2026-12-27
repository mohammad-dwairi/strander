import { DiffView } from "../../components/code/DiffView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { nameOf, type PlaceOfWorktree } from "../code/places";
import styles from "./Git.module.css";
import { GitError } from "./GitProblem";
import { useWorktreeFile } from "./queries";

export interface WorktreeFilePageProps {
  readonly codebase: CodebaseOfProject;
  readonly worktree: PlaceOfWorktree;
  readonly path: string;
}

/** What was changed in a file of a worktree since the last commit there, as the disk has it by now. */
export function WorktreeFilePage({
  codebase,
  worktree,
  path,
}: WorktreeFilePageProps) {
  const { data, error } = useWorktreeFile(codebase, worktree.id, path);
  const name = nameOf(path);
  const isThere = data && (data.before !== null || data.after !== null);
  return (
    <article
      aria-label={`Changes in ${name}, ${worktree.name}`}
      className={styles.page}
    >
      {error ? (
        <GitError error={error} />
      ) : (
        data &&
        (isThere ? (
          <DiffView
            name={name}
            before={data.before ?? ""}
            now={data.after ?? ""}
            sides={{ before: "HEAD", now: `Worktree ${worktree.name}` }}
          />
        ) : (
          <p className={styles.nothing}>
            This file is not in the worktree any more.
          </p>
        ))
      )}
    </article>
  );
}
