import { DiffView } from "../../../components/code";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { nameOf, type PlaceOfWorktree } from "../../../records/codebase";
import { useWorktreeFile } from "../../../records/git";
import styles from "../git.module.css";
import { GitError } from "../problem";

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
