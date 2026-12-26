import type { ReactNode } from "react";
import { Button } from "../../components/Button";
import type { Project } from "../../ipc/types/Project";
import { Mark } from "../Mark";
import { sentenceMoment } from "../words";
import styles from "./ProjectHome.module.css";

export interface ProjectHomeProps {
  readonly project: Project;
  readonly now: Date;
  readonly onEdit: () => void;
  /** What the project holds. */
  readonly children: ReactNode;
}

/** The home page of a project: its name, what it is about, and what it holds. */
export function ProjectHome({
  project,
  now,
  onEdit,
  children,
}: ProjectHomeProps) {
  const { name, description } = project.details;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Mark name={name} colour={project.colour} size="large" />
        <h1 className={`selectable ${styles.name}`}>{name}</h1>
      </header>
      {description ? (
        <p className={`selectable ${styles.description}`}>{description}</p>
      ) : (
        <div>
          <Button icon="pencil" onPress={onEdit}>
            Add a description
          </Button>
        </div>
      )}
      {children}
      <p className={styles.dates}>
        Started {sentenceMoment(project.createdAt, now)}, last changed{" "}
        {sentenceMoment(project.updatedAt, now)}
      </p>
    </div>
  );
}
