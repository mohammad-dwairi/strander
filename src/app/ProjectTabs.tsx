import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { MenuItem } from "../components/Menu";
import { useTabOrder } from "../components/TabOrder";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import styles from "./ProjectTabs.module.css";

export interface ProjectTabsProps {
  /** The projects that are open, in the order of their tabs. */
  readonly projects: readonly Project[];
  /** The one on screen, or nothing for Home. */
  readonly openId?: string;
  /** Goes to a project where the person left it. */
  readonly onGoTo: (id: string) => void;
  readonly onClose: (id: string) => void;
  /** Opens a project in another window too. */
  readonly onOpenWindow: (id: string) => void;
  /** Puts a project before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void;
}

/** The projects that are open in the window, side by side under the title bar. */
export function ProjectTabs({
  projects,
  openId,
  onGoTo,
  onClose,
  onOpenWindow,
  onMove,
}: ProjectTabsProps) {
  const order = useTabOrder({
    tabs: projects.map(({ id, details: { name } }) => ({ id, name })),
    onMove,
    menuEnd: (id) => (
      <>
        <MenuItem
          icon={<Icon name="open" />}
          name="Open in new window"
          onAction={() => onOpenWindow(id)}
        />
        <MenuItem
          icon={<Icon name="close" />}
          name="Close"
          onAction={() => onClose(id)}
        />
      </>
    ),
  });
  return (
    <nav aria-label="Open projects" className={styles.tabs}>
      {projects.map(({ id, colour, details: { name } }) => (
        <span
          key={id}
          {...order.tab(id, styles.tab)}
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
      {order.over}
    </nav>
  );
}
