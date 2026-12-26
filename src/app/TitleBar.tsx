import type { ReactNode } from "react";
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
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./TitleBar.module.css";

export interface TitleBarProps {
  readonly workspaces: readonly Workspace[];
  /** The open workspace, or nothing before there is one. */
  readonly workspace?: Workspace;
  readonly projects: readonly Project[];
  /** The project on screen, or nothing for the workspace's home. */
  readonly project?: Project;
  readonly canCreate: boolean;
  readonly onOpenWorkspace: (id: string) => void;
  readonly onCreateWorkspace: () => void;
  readonly onGoTo: (id?: string) => void;
  readonly onCreate: () => void;
}

/**
 * The bar across the top, under the Mac's window controls: the workspace, the project in it, the ways to others, and the
 * goal. A press on what carries Tauri's drag-region attribute drags the window, so no control carries it.
 */
export function TitleBar({
  workspaces,
  workspace,
  projects,
  project,
  canCreate,
  onOpenWorkspace,
  onCreateWorkspace,
  onGoTo,
  onCreate,
}: TitleBarProps) {
  return (
    <header
      data-tauri-drag-region
      data-glow={project?.colour ?? "home"}
      className={styles.bar}
    >
      {workspace && (
        <div data-tauri-drag-region className={styles.place}>
          <Switcher
            label={`${workspace.name}, go to another workspace`}
            menu="Workspaces"
            open={{ id: workspace.id, name: workspace.name }}
            others={workspaces}
            onOpen={onOpenWorkspace}
          >
            <MenuItem className={styles.item} onAction={onCreateWorkspace}>
              <Icon name="plus" />
              New workspace
            </MenuItem>
          </Switcher>
          {project && (
            <>
              <span aria-hidden className={styles.slash}>
                /
              </span>
              <Switcher
                label={`${project.details.name}, go to another project`}
                menu="Projects"
                open={rowOf(project)}
                others={projects.map(rowOf)}
                onOpen={onGoTo}
              >
                <MenuItem
                  className={styles.item}
                  isDisabled={!canCreate}
                  onAction={onCreate}
                >
                  <Icon name="plus" />
                  New project
                </MenuItem>
              </Switcher>
            </>
          )}
        </div>
      )}
      {project && (
        <div data-tauri-drag-region className={styles.goal}>
          <span className={styles.label}>Goal</span>
          <span className={styles.cut}>{project.details.goal}</span>
        </div>
      )}
      <span data-tauri-drag-region className={styles.space} />
      {workspace && (
        <IconButton
          icon="plus"
          label="New project"
          shortcut="⌘N"
          isDisabled={!canCreate}
          onPress={onCreate}
        />
      )}
    </header>
  );
}

interface Row {
  readonly id: string;
  readonly name: string;
  readonly colour?: Project["colour"];
}

const rowOf = ({ id, colour, details }: Project): Row => ({
  id,
  colour,
  name: details.name,
});

interface SwitcherProps {
  readonly label: string;
  /** What the menu lists. */
  readonly menu: string;
  readonly open: Row;
  /** Everything that can be open, with what is. */
  readonly others: readonly Row[];
  readonly onOpen: (id: string) => void;
  /** The item that creates another. */
  readonly children: ReactNode;
}

/** Names what is open, and has a menu of the others. */
function Switcher({
  label,
  menu,
  open,
  others,
  onOpen,
  children,
}: SwitcherProps) {
  return (
    <MenuTrigger>
      <Button className={styles.switcher} aria-label={label}>
        <Mark name={open.name} colour={open.colour} size="medium" />
        <span className={styles.name}>{open.name}</span>
        <Icon name="chevron-down" />
      </Button>
      <Popover className={styles.popover} placement="bottom start">
        <Menu aria-label={menu} className={styles.menu}>
          {others.map(({ id, name, colour }) => (
            <MenuItem
              key={id}
              id={id}
              textValue={name}
              className={styles.item}
              onAction={() => onOpen(id)}
            >
              <Mark name={name} colour={colour} size="small" />
              <span className={styles.cut}>{name}</span>
              {id === open.id && (
                <span className={styles.current}>
                  <Icon name="check" />
                </span>
              )}
            </MenuItem>
          ))}
          <Separator className={styles.separator} />
          {children}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
