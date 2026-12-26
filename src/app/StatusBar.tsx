import { momentWords } from "../features/projects/words";
import type { Project } from "../ipc/types/Project";
import styles from "./StatusBar.module.css";

export interface StatusBarProps {
  readonly projects: readonly Project[];
  readonly project?: Project;
  readonly now: Date;
}

/** Where the window is, and when something was last saved. */
export function StatusBar({ projects, project, now }: StatusBarProps) {
  const lastSaved = projects
    .map(({ updatedAt }) => Date.parse(updatedAt))
    .reduce((last, moment) => Math.max(last, moment), 0);
  const path = project ? ["Projects", project.details.name] : ["Home", "Today"];
  return (
    <footer className={styles.bar}>
      <span className={styles.path}>
        {path[0]}
        <span aria-hidden>›</span>
        <span className={styles.last}>{path[1]}</span>
      </span>
      {lastSaved > 0 && (
        <span className={styles.saved}>
          Saved {momentWords(new Date(lastSaved).toISOString(), now)}
        </span>
      )}
    </footer>
  );
}
