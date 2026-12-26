import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./ProjectTabs.module.css";

export interface ProjectTabsProps {
  readonly workspace: Workspace;
  /** The projects that are open, in the order of their tabs. */
  readonly projects: readonly Project[];
  /** The one on screen, or nothing for the workspace itself. */
  readonly openId?: string;
  /** Goes to a project where the person left it, or to the workspace itself. */
  readonly onGoTo: (id?: string) => void;
  readonly onClose: (id: string) => void;
}

/** The projects that are open in the window, side by side under the title bar, after the workspace that they are in. */
export function ProjectTabs({
  workspace,
  projects,
  openId,
  onGoTo,
  onClose,
}: ProjectTabsProps) {
  return (
    <nav aria-label="Open projects" className={styles.tabs}>
      <span
        className={styles.tab}
        data-workspace
        data-open={!openId || undefined}
      >
        <Button
          aria-current={openId ? undefined : "page"}
          className={styles.name}
          onPress={() => onGoTo()}
        >
          <Mark name={workspace.name} size="small" />
          <span className={styles.title}>{workspace.name}</span>
        </Button>
      </span>
      {projects.map(({ id, colour, details: { name } }) => (
        <span
          key={id}
          className={styles.tab}
          data-open={id === openId || undefined}
        >
          <Button
            aria-current={id === openId ? "page" : undefined}
            className={styles.name}
            onPress={() => onGoTo(id)}
          >
            <Mark name={name} colour={colour} size="small" />
            <span className={styles.title}>{name}</span>
          </Button>
          <Button
            aria-label={`Close ${name}`}
            className={styles.close}
            onPress={() => onClose(id)}
          >
            <Icon name="close" />
          </Button>
        </span>
      ))}
    </nav>
  );
}
