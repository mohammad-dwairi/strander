import { type ReactNode, useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { Menu, MenuItem, MenuLine, MenuSection } from "../components/Menu";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import { type Listed, ListedIcon, listWords } from "./lists";
import styles from "./TitleBar.module.css";
import { WindowControls } from "./WindowControls";

export interface TitleBarProps {
  /** The colour of the project on screen, which the bar glows in. */
  readonly project?: Project;
  /** What the bar has in an open workspace. Before one was chosen it is empty. */
  readonly children?: ReactNode;
  /** The tabs of the open projects, in a row of their own under it. */
  readonly tabs?: ReactNode;
}

/**
 * The bar across the top, under the Mac's window controls. A press on what carries Tauri's drag-region attribute drags
 * the window, so no control carries it.
 */
export function TitleBar({ project, children, tabs }: TitleBarProps) {
  return (
    <header data-glow={project?.colour ?? "home"} className={styles.top}>
      <div data-tauri-drag-region className={styles.bar}>
        <WindowControls />
        {children}
      </div>
      {tabs}
    </header>
  );
}

export interface ToolbarProps {
  readonly workspace: Workspace;
  /** The project on screen, or nothing for Home. */
  readonly project?: Project;
  /** The projects that have a tab, in the order of the tabs. */
  readonly open: readonly Project[];
  /** The others that the person opened last. */
  readonly recent: readonly Project[];
  /** What can be created where the person is, and what of it cannot be now. */
  readonly creatable: readonly Listed[];
  readonly blocked: readonly Listed[];
  /** Whether something is in front of the window, so that ⌘N opens nothing over it. */
  readonly isCovered: boolean;
  readonly onGoTo: (id: string) => void;
  /** Goes to the page with all projects. */
  readonly onShowAll: () => void;
  readonly onCreate: (what: Listed) => void;
  readonly onRenameWorkspace: () => void;
  /** Goes back to the choice of a workspace. */
  readonly onSwitchWorkspace: () => void;
}

/** The title bar's controls: where the window is, with the way to other projects, what is new, and the settings. */
export function Toolbar({
  workspace,
  project,
  open,
  recent,
  creatable,
  blocked,
  isCovered,
  onGoTo,
  onShowAll,
  onCreate,
  onRenameWorkspace,
  onSwitchWorkspace,
}: ToolbarProps) {
  const name = project?.details.name ?? "Home";
  const row = ({ id, colour, details }: Project) => (
    <MenuItem
      key={id}
      id={id}
      icon={<Mark name={details.name} colour={colour} size="small" />}
      name={details.name}
      isCurrent={id === project?.id}
      onAction={() => onGoTo(id)}
    />
  );
  return (
    <>
      <Menu
        label="Projects"
        trigger={
          <Button
            className={styles.switcher}
            aria-label={`${name}, go to another project`}
          >
            {project ? (
              <Mark name={name} colour={project.colour} size="medium" />
            ) : (
              <Icon name="home" />
            )}
            <span className={styles.name}>{name}</span>
            <Icon name="chevron-down" />
          </Button>
        }
      >
        {open.length > 0 && (
          <MenuSection title="Open projects">{open.map(row)}</MenuSection>
        )}
        {recent.length > 0 && (
          <MenuSection title="Recent projects">{recent.map(row)}</MenuSection>
        )}
        {open.length + recent.length > 0 && <MenuLine />}
        <MenuItem
          icon={<Icon name="folder" />}
          name="All projects"
          onAction={onShowAll}
        />
      </Menu>
      <span data-tauri-drag-region className={styles.space} />
      <NewMenu
        creatable={creatable}
        blocked={blocked}
        isCovered={isCovered}
        onCreate={onCreate}
      />
      <Menu
        label="Settings"
        trigger={<IconButton icon="gear" label="Settings" />}
      >
        <MenuSection title={`Workspace: ${workspace.name}`}>
          <MenuItem
            icon={<Icon name="switch" />}
            name="Switch workspace"
            onAction={onSwitchWorkspace}
          />
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Rename workspace"
            onAction={onRenameWorkspace}
          />
        </MenuSection>
      </Menu>
    </>
  );
}

/** What can be created where the person is. The keys open it too. */
function NewMenu({
  creatable,
  blocked,
  isCovered,
  onCreate,
}: Pick<ToolbarProps, "creatable" | "blocked" | "isCovered" | "onCreate">) {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isNew =
        event.key.toLowerCase() === "n" &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey;
      if (!isNew) return;
      event.preventDefault();
      // What is typed in a dialog would be behind the menu.
      if (!isCovered) setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isCovered]);

  return (
    <Menu
      label="Create"
      isOpen={isOpen}
      onOpenChange={setOpen}
      trigger={<IconButton icon="plus" label="Create" shortcut="⌘N" />}
    >
      {creatable.map((what) => (
        <MenuItem
          key={what}
          icon={<ListedIcon what={what} />}
          name={`New ${listWords(what).one}`}
          isDisabled={blocked.includes(what)}
          onAction={() => onCreate(what)}
        />
      ))}
    </Menu>
  );
}
