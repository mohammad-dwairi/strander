import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { Menu, MenuItem } from "../components/Menu";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./TitleBar.module.css";

export interface TitleBarProps {
  /** The open workspace, or nothing before one was chosen. */
  readonly workspace?: Workspace;
  readonly projects?: readonly Project[];
  /** The project on screen, or nothing for the workspace itself. */
  readonly project?: Project;
  readonly onGoTo?: (id?: string) => void;
}

/**
 * The bar across the top, under the Mac's window controls: the workspace, which leads to its home, and the project in
 * it, with the way to others. A press on what carries Tauri's drag-region attribute drags the window, so no control
 * carries it.
 */
export function TitleBar({
  workspace,
  projects = [],
  project,
  onGoTo,
}: TitleBarProps) {
  return (
    <header
      data-tauri-drag-region
      data-glow={project?.colour ?? "home"}
      className={styles.bar}
    >
      {workspace && onGoTo && (
        <div data-tauri-drag-region className={styles.place}>
          <Button
            aria-label={`${workspace.name}, go to its home`}
            className={styles.switcher}
            onPress={() => onGoTo()}
          >
            <Mark name={workspace.name} size="medium" />
            <span className={styles.name}>{workspace.name}</span>
          </Button>
          {project && (
            <>
              <span aria-hidden className={styles.slash}>
                /
              </span>
              <ProjectSwitcher
                open={project}
                projects={projects}
                onOpen={onGoTo}
              />
            </>
          )}
        </div>
      )}
      <span data-tauri-drag-region className={styles.space} />
    </header>
  );
}

interface ProjectSwitcherProps {
  readonly open: Project;
  /** Every project of the workspace, with the open one. */
  readonly projects: readonly Project[];
  readonly onOpen: (id: string) => void;
}

/** Names the open project, and has a menu of the others. */
function ProjectSwitcher({ open, projects, onOpen }: ProjectSwitcherProps) {
  const { name } = open.details;
  return (
    <Menu
      label="Projects"
      trigger={
        <Button
          className={styles.switcher}
          aria-label={`${name}, go to another project`}
        >
          <Mark name={name} colour={open.colour} size="medium" />
          <span className={styles.name}>{name}</span>
          <Icon name="chevron-down" />
        </Button>
      }
    >
      {projects.map(({ id, colour, details }) => (
        <MenuItem
          key={id}
          id={id}
          icon={<Mark name={details.name} colour={colour} size="small" />}
          name={details.name}
          isCurrent={id === open.id}
          onAction={() => onOpen(id)}
        />
      ))}
    </Menu>
  );
}
