import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { useWorktrees } from "../../../records/git";
import styles from "../history/history-panel.module.css";
import { GitError } from "../problem";
import { WorktreeRow } from "./worktree-row";

const ROW_HEIGHT = 24;

export interface WorktreeListProps {
  readonly codebase: CodebaseOfProject;
  /** Whether the person lets Strander read all of them, and not only the folder that they linked. */
  readonly isAllowed: boolean;
  readonly chosen?: string;
  readonly now: Date;
  readonly onChoose: (id: string) => void;
}

/** The worktrees of a repository, with the last commit of each and how many of its files are changed. */
export function WorktreeList({
  codebase,
  isAllowed,
  chosen,
  now,
  onChoose,
}: WorktreeListProps) {
  const { data, error, refetch } = useWorktrees(codebase);
  if (error)
    return (
      <div className={styles.problem}>
        <GitError
          error={error}
          actions={[{ name: "Try again", onPress: () => void refetch() }]}
        />
      </div>
    );
  return (
    <div className={styles.rows}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <ListBox
          aria-label="Worktrees"
          items={data ?? []}
          dependencies={[now, isAllowed]}
          className={styles.list}
          selectionMode="single"
          selectionBehavior="replace"
          disallowEmptySelection
          selectedKeys={chosen ? [chosen] : []}
          onSelectionChange={(keys) => {
            const [key] = keys === "all" ? [] : keys;
            if (key !== undefined) onChoose(String(key));
          }}
        >
          {(worktree) => (
            <WorktreeRow
              codebase={codebase}
              worktree={worktree}
              isRead={isAllowed || worktree.isLinked}
              now={now}
            />
          )}
        </ListBox>
      </Virtualizer>
    </div>
  );
}
