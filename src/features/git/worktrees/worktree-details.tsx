import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import { Button } from "../../../components/controls";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { GitChange } from "../../../ipc/types/git-change";
import type { Worktree } from "../../../ipc/types/worktree";
import { useWorktree } from "../../../records/git";
import { ChangedFile } from "../changed-file";
import styles from "../history/history-panel.module.css";
import { GitError } from "../problem";
import { Allow } from "./allow";

const ROW_HEIGHT = 24;

export interface WorktreeDetailsProps {
  readonly codebase: CodebaseOfProject;
  readonly worktree: Worktree;
  /** Whether the person lets Strander read it. */
  readonly isAllowed: boolean;
  /** Shows what was changed in a file. */
  readonly onOpen: (path: string) => void;
  /** Shows the commits of a branch. */
  readonly onShowCommits: (branch: string) => void;
}

/** Where a worktree is, and which of its files are changed since its last commit. */
export function WorktreeDetails({
  codebase,
  worktree: { id, folder, branch, commit, isGone },
  isAllowed,
  onOpen,
  onShowCommits,
}: WorktreeDetailsProps) {
  const isRead = isAllowed && !isGone;
  const { data, error } = useWorktree(codebase, isRead ? id : undefined, true);
  return (
    <section aria-label="Worktree details" className={styles.details}>
      {isGone ? (
        <p className={styles.note}>
          Git does not find the folder of this worktree any more.
        </p>
      ) : !isAllowed ? (
        <Allow codebase={codebase} />
      ) : error ? (
        <div className={styles.problem}>
          <GitError error={error} />
        </div>
      ) : (
        data && (
          <>
            <h3 className={styles.count}>
              {data.changes.length === 0
                ? "No uncommitted changes"
                : data.isCut
                  ? `The first ${data.changes.length} uncommitted changes`
                  : `${data.changes.length} uncommitted ${data.changes.length === 1 ? "change" : "changes"}`}
            </h3>
            <div className={styles.files}>
              <Virtualizer
                layout={ListLayout}
                layoutOptions={{ rowSize: ROW_HEIGHT }}
              >
                <ListBox
                  aria-label="Files of the worktree"
                  items={data.changes.map((change) => ({
                    ...change,
                    id: change.path,
                  }))}
                  className={styles.list}
                  onAction={(path) => onOpen(String(path))}
                >
                  {(change: GitChange) => <ChangedFile change={change} />}
                </ListBox>
              </Virtualizer>
            </div>
          </>
        )
      )}
      <div
        role="group"
        aria-label="Folder"
        tabIndex={0}
        className={styles.about}
      >
        <p className={styles.path}>{folder}</p>
      </div>
      {branch && commit && (
        <div className={styles.action}>
          <Button onPress={() => onShowCommits(branch)}>Show commits</Button>
        </div>
      )}
    </section>
  );
}
