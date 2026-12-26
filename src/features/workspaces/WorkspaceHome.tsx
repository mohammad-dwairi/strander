import { Button as RowButton } from "react-aria-components";
import { Button } from "../../components/Button";
import type { Project } from "../../ipc/types/Project";
import type { Workspace } from "../../ipc/types/Workspace";
import { Mark } from "../Mark";
import { dayWords } from "../words";
import styles from "./WorkspaceHome.module.css";

export interface WorkspaceHomeProps {
  readonly workspace: Workspace;
  /** Nothing until they are read. */
  readonly projects?: readonly Project[];
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  readonly onCreate: () => void;
}

/** The home page of a workspace: the day, and each project with what it is for. */
export function WorkspaceHome({
  workspace,
  projects,
  now,
  onOpen,
  onCreate,
}: WorkspaceHomeProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={`selectable ${styles.title}`}>{workspace.name}</h1>
        <p className={styles.day}>{dayWords(now)}</p>
      </header>
      {projects?.length === 0 && (
        <div className={styles.empty}>
          <p>
            This workspace has no projects yet. Each one starts with a single
            goal.
          </p>
          <Button kind="primary" icon="plus" onPress={onCreate}>
            Create the first project
          </Button>
        </div>
      )}
      {projects && projects.length > 0 && (
        <section>
          <h2 className={styles.label}>Projects</h2>
          <ul aria-label="Projects" className={styles.projects}>
            {projects.map((project) => (
              <li key={project.id}>
                <Row project={project} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({
  project,
  onOpen,
}: {
  readonly project: Project;
  readonly onOpen: (id: string) => void;
}) {
  const { name, goal } = project.details;
  return (
    <RowButton className={styles.row} onPress={() => onOpen(project.id)}>
      <Mark name={name} colour={project.colour} size="large" />
      <span className={styles.words}>
        <span className={styles.name}>{name}</span>
        <span className={styles.goal}>{goal}</span>
      </span>
    </RowButton>
  );
}
