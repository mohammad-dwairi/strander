import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import styles from "./ProjectTabs.module.css";

export interface ProjectTabsProps {
  /** The projects that are open, in the order of their tabs. */
  readonly projects: readonly Project[];
  /** The one on screen, or nothing for Home. */
  readonly openId?: string;
  /** Goes to a project where the person left it, or to Home. */
  readonly onGoTo: (id?: string) => void;
  readonly onClose: (id: string) => void;
}

/** The projects that are open in the window, side by side under the title bar, after Home. */
export function ProjectTabs({
  projects,
  openId,
  onGoTo,
  onClose,
}: ProjectTabsProps) {
  return (
    <nav aria-label="Open projects" className={styles.tabs}>
      <span className={styles.tab} data-home data-open={!openId || undefined}>
        <Button
          aria-current={openId ? undefined : "page"}
          className={styles.name}
          onPress={() => onGoTo()}
        >
          <Icon name="home" />
          <span className={styles.title}>Home</span>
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
