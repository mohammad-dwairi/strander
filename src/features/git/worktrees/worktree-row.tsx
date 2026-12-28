import { ListBoxItem } from "react-aria-components";
import { Icon } from "../../../components/controls";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { Worktree } from "../../../ipc/types/worktree";
import { nameOf } from "../../../records/codebase";
import { headWords, useWorktree } from "../../../records/git";
import { momentWords } from "../../../records/words";
import styles from "../history/history-panel.module.css";

export function WorktreeRow({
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
