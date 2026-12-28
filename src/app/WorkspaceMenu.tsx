import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { Menu, MenuItem, MenuLine } from "../components/Menu";
import { WorkspaceMark } from "../features/workspaces/WorkspaceMark";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./Frame.module.css";

export interface WorkspaceMenuProps {
  /** The open one. */
  readonly workspace: Workspace;
  /** All of them. */
  readonly workspaces: readonly Workspace[];
  readonly onOpen: (id: string) => void;
  readonly onRename: () => void;
  readonly onCreate: () => void;
}

/** Shows which workspace is open, at the lower end of the strip at the right, and leads to the others. */
export function WorkspaceMenu({
  workspace,
  workspaces,
  onOpen,
  onRename,
  onCreate,
}: WorkspaceMenuProps) {
  const row = (one: Workspace) => (
    <MenuItem
      key={one.id}
      id={one.id}
      icon={<WorkspaceMark workspace={one} size="small" />}
      name={one.name}
      isCurrent={one.id === workspace.id}
      onAction={() => onOpen(one.id)}
    />
  );
  const label = `Workspace: ${workspace.name}`;
  const others = workspaces.filter(({ isPersonal }) => !isPersonal);
  return (
    <Menu
      label={label}
      placement="left bottom"
      trigger={
        <Button aria-label={label} className={styles.switch} data-at="end">
          <WorkspaceMark workspace={workspace} size="medium" />
        </Button>
      }
    >
      {workspaces.filter(({ isPersonal }) => isPersonal).map(row)}
      {others.length > 0 && <MenuLine />}
      {others.map(row)}
      <MenuLine />
      {!workspace.isPersonal && (
        <MenuItem
          icon={<Icon name="pencil" />}
          name={`Rename “${workspace.name}”…`}
          onAction={onRename}
        />
      )}
      <MenuItem
        icon={<Icon name="plus" />}
        name="New workspace…"
        onAction={onCreate}
      />
    </Menu>
  );
}
