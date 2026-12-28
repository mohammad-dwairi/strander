import { DiffView } from "../../../components/code";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { nameOf } from "../../../records/codebase";
import { shortHash, useCommitFile } from "../../../records/git";
import styles from "../git.module.css";
import { GitError } from "../problem";

export interface CommitFilePageProps {
  readonly codebase: CodebaseOfProject;
  /** The hash of the commit. */
  readonly commit: string;
  readonly path: string;
}

/** What a commit changed in a file. */
export function CommitFilePage({
  codebase,
  commit,
  path,
}: CommitFilePageProps) {
  const { data, error } = useCommitFile(codebase, commit, path);
  const name = nameOf(path);
  const short = shortHash(commit);
  const hasText = data && (data.before !== null || data.after !== null);
  return (
    <article aria-label={`${name} in ${short}`} className={styles.page}>
      {error && <GitError error={error} />}
      {data &&
        (hasText ? (
          <DiffView
            name={name}
            before={data.before ?? ""}
            now={data.after ?? ""}
            sides={{ before: "Before", now: `Commit ${short}` }}
          />
        ) : (
          // Such as another repository within this one.
          <p className={styles.nothing}>There is no text to compare here.</p>
        ))}
    </article>
  );
}
