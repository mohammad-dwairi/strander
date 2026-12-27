import {
  ListBox,
  ListBoxItem,
  ListLayout,
  Virtualizer,
} from "react-aria-components";
import { Icon } from "../../components/Icon";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { Worktree } from "../../ipc/types/Worktree";
import { nameOf } from "../code/places";
import { momentWords } from "../words";
import { GitError } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import { headWords } from "./history";
import { useWorktree, useWorktrees } from "./queries";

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

function WorktreeRow({
  codebase,
  worktree,
  isRead,
  now,
}: {
  readonly codebase: CodebaseOfProject;
  readonly worktree: Worktree;
  readonly isRead: boolean;
  readonly now: Date;
}) {
  const { id, folder, commit, isLinked, isLocked, isGone } = worktree;
  // Only the rows in sight are drawn, so only these are read.
  const { data } = useWorktree(codebase, isRead && !isGone ? id : undefined);
  const count = data?.changes.length ?? 0;
  const about = [
    isLinked && "Linked folder",
    isLocked && "Locked",
    isGone && "Missing",
  ].filter((words) => words !== false);
  return (
    <ListBoxItem
      id={id}
      textValue={`${headWords(worktree)}, ${nameOf(folder)}`}
      className={styles.commit}
    >
      <span className={styles.branch}>
        <Icon name="branch" />
        <span className={styles.subject}>{headWords(worktree)}</span>
      </span>
      <span className={styles.place}>{nameOf(folder)}</span>
      <span className={styles.labels}>
        {about.map((words) => (
          <span key={words} className={styles.name}>
            <span>{words}</span>
          </span>
        ))}
      </span>
      <span className={styles.last}>{commit?.subject}</span>
      <span className={styles.changed}>
        {count > 0 && `${count}${data?.isCut ? "+" : ""} changed`}
      </span>
      <span className={styles.time}>
        {commit?.authoredAt && momentWords(commit.authoredAt, now)}
      </span>
    </ListBoxItem>
  );
}
