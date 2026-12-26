import type { ReactNode } from "react";
import { Button as RowButton } from "react-aria-components";
import { Button } from "../../components/Button";
import { ShowAll } from "../../components/ShowAll";
import type { Project } from "../../ipc/types/Project";
import type { Workspace } from "../../ipc/types/Workspace";
import { Mark } from "../Mark";
import { dayWords } from "../words";
import styles from "./WorkspaceHome.module.css";

export interface WorkspaceHomeProps {
  readonly workspace: Workspace;
  /** The few that the person opened last. Nothing until they are read. */
  readonly projects?: readonly Project[];
  /** How many projects there are with the others. */
  readonly count: number;
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  /** Goes to the page with all projects. */
  readonly onShowAll: () => void;
  /** Each is nothing while there is nowhere to create it. */
  readonly onCreateScratch?: () => void;
  readonly onCreateDocument?: () => void;
  readonly onCreateProject?: () => void;
  /** What the workspace holds beside its projects. */
  readonly children: ReactNode;
}

/** The landing page of a workspace: the day, what a person starts most, the projects opened last, and what is in none of them. */
export function WorkspaceHome({
  workspace,
  projects,
  count,
  now,
  onOpen,
  onShowAll,
  onCreateScratch,
  onCreateDocument,
  onCreateProject,
  children,
}: WorkspaceHomeProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={`selectable ${styles.title}`}>{workspace.name}</h1>
          <p className={styles.day}>{dayWords(now)}</p>
        </div>
        <div role="group" aria-label="Quick actions" className={styles.quick}>
          <Button
            icon="scratch"
            isDisabled={!onCreateScratch}
            onPress={onCreateScratch}
          >
            New scratch
          </Button>
          <Button
            icon="document"
            isDisabled={!onCreateDocument}
            onPress={onCreateDocument}
          >
            New document
          </Button>
          <Button
            icon="folder"
            isDisabled={!onCreateProject}
            onPress={onCreateProject}
          >
            New project
          </Button>
        </div>
      </header>
      <div className={styles.columns}>
        {projects && (
          <section className={styles.projects}>
            <h2 className={styles.label}>Projects</h2>
            {projects.length === 0 ? (
              <p className={styles.nothing}>No projects yet.</p>
            ) : (
              <ul aria-label="Projects" className={styles.list}>
                {projects.map((project) => (
                  <li key={project.id}>
                    <Row project={project} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            )}
            {count > projects.length && (
              <ShowAll count={count} of="projects" onPress={onShowAll} />
            )}
          </section>
        )}
        <div className={styles.beside}>{children}</div>
      </div>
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
  const { name, description } = project.details;
  return (
    <RowButton className={styles.row} onPress={() => onOpen(project.id)}>
      <Mark name={name} colour={project.colour} size="large" />
      <span className={styles.words}>
        <span className={styles.name}>{name}</span>
        {description && (
          <span className={styles.description}>{description}</span>
        )}
      </span>
    </RowButton>
  );
}
