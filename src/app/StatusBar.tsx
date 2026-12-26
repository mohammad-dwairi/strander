import { Fragment } from "react";
import { momentWords } from "../features/words";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./StatusBar.module.css";

export interface StatusBarProps {
  readonly workspace?: Workspace;
  readonly projects: readonly Project[];
  readonly project?: Project;
  readonly now: Date;
}

/** Where the window is, and when something in the workspace was last saved. */
export function StatusBar({
  workspace,
  projects,
  project,
  now,
}: StatusBarProps) {
  const saved = [workspace, ...projects]
    .filter((record) => record !== undefined)
    .map(({ updatedAt }) => Date.parse(updatedAt));
  const path = workspace
    ? [workspace.name, project?.details.name, "Home"].filter(Boolean)
    : [];
  return (
    <footer className={styles.bar}>
      <span className={styles.path}>
        {path.map((step, place) => (
          <Fragment key={place}>
            {place > 0 && <span aria-hidden>›</span>}
            <span className={styles.step}>{step}</span>
          </Fragment>
        ))}
      </span>
      {saved.length > 0 && (
        <span className={styles.saved}>
          Saved {momentWords(new Date(Math.max(...saved)).toISOString(), now)}
        </span>
      )}
    </footer>
  );
}
