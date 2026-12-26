import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { ProgressBar } from "../features/projects/ProgressBar";
import { ProjectMark } from "../features/projects/ProjectMark";
import { measureWords } from "../features/projects/words";
import type { Project } from "../ipc/types/Project";
import styles from "./TitleBar.module.css";

export interface TitleBarProps {
  readonly projects: readonly Project[];
  /** The project on screen, or nothing for Home. */
  readonly project?: Project;
  readonly canCreate: boolean;
  readonly onGoTo: (id?: string) => void;
  readonly onCreate: () => void;
}

/**
 * The bar across the top, under the Mac's window controls: where the window is, the way elsewhere, and the goal. A
 * press on what carries Tauri's drag-region attribute drags the window, so no control carries it.
 */
export function TitleBar({
  projects,
  project,
  canCreate,
  onGoTo,
  onCreate,
}: TitleBarProps) {
  const goal = project?.details.goal;
  return (
    <header
      data-tauri-drag-region
      data-glow={project?.colour ?? "home"}
      className={styles.bar}
    >
      <MenuTrigger>
        <Button
          className={styles.switcher}
          aria-label={`${project?.details.name ?? "Home"}, go to another project`}
        >
          {project ? (
            <ProjectMark project={project} size="medium" />
          ) : (
            <Icon name="home" />
          )}
          <span className={styles.name}>{project?.details.name ?? "Home"}</span>
          <Icon name="chevron-down" />
        </Button>
        <Popover className={styles.popover} placement="bottom start">
          <Menu aria-label="Go to" className={styles.menu}>
            <MenuItem className={styles.item} onAction={() => onGoTo()}>
              <Icon name="home" />
              Home
            </MenuItem>
            {projects.map((other) => (
              <MenuItem
                key={other.id}
                id={other.id}
                textValue={other.details.name}
                className={styles.item}
                onAction={() => onGoTo(other.id)}
              >
                <ProjectMark project={other} size="small" />
                <span className={styles.cut}>{other.details.name}</span>
              </MenuItem>
            ))}
            <Separator className={styles.separator} />
            <MenuItem
              className={styles.item}
              isDisabled={!canCreate}
              onAction={onCreate}
            >
              <Icon name="plus" />
              New project
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
      {goal && (
        <div data-tauri-drag-region className={styles.goal}>
          <span className={styles.label}>Goal</span>
          <span className={styles.cut}>{goal.statement}</span>
          {goal.measure && (
            <>
              <span className={styles.progress}>
                <ProgressBar measure={goal.measure} />
              </span>
              <span className={styles.measure}>
                {measureWords(goal.measure)}
              </span>
            </>
          )}
        </div>
      )}
      <span data-tauri-drag-region className={styles.space} />
      <IconButton
        icon="plus"
        label="New project"
        shortcut="⌘N"
        isDisabled={!canCreate}
        onPress={onCreate}
      />
    </header>
  );
}
