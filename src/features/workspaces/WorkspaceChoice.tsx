import { Button as RowButton } from "react-aria-components";
import { Button } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Logo } from "../../components/Logo";
import type { Workspace } from "../../ipc/types/Workspace";
import { Mark } from "../Mark";
import styles from "./WorkspaceChoice.module.css";

export interface WorkspaceChoiceProps {
  /** At least one. */
  readonly workspaces: readonly Workspace[];
  /** The one that was open last, which can be gone. */
  readonly lastId?: string;
  readonly onOpen: (id: string) => void;
  readonly onCreate: () => void;
}

/** Asks which workspace to enter. The one that was open last has the focus, so that Return is enough to go on in it. */
export function WorkspaceChoice({
  workspaces,
  lastId,
  onOpen,
  onCreate,
}: WorkspaceChoiceProps) {
  const last = workspaces.find(({ id }) => id === lastId);
  const first = last ?? workspaces[0];
  return (
    <div className={styles.page}>
      <Logo />
      <h1 className={styles.title}>Choose a workspace</h1>
      <ul aria-label="Workspaces" className={styles.list}>
        {workspaces.map((workspace) => (
          <li key={workspace.id}>
            <RowButton
              autoFocus={workspace === first}
              className={styles.row}
              onPress={() => onOpen(workspace.id)}
            >
              <Mark name={workspace.name} size="large" />
              <span className={styles.name}>{workspace.name}</span>
              {workspace === last && (
                <span className={styles.last}>Opened last</span>
              )}
            </RowButton>
          </li>
        ))}
      </ul>
      <Buttons fills>
        <Button icon="plus" onPress={onCreate}>
          New workspace
        </Button>
      </Buttons>
    </div>
  );
}
