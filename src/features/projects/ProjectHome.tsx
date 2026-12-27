import type { ReactNode } from "react";
import type { Project } from "../../ipc/types/Project";
import { Announcements } from "../announcements/Announcements";
import type { Pin } from "../../ipc/types/Pin";
import { Pins } from "../pins/Pins";
import { Mark } from "../Mark";
import { sentenceMoment } from "../words";
import styles from "./ProjectHome.module.css";

export interface ProjectHomeProps {
  readonly project: Project;
  readonly now: Date;
  readonly onOpenPin: (pin: Pin) => void;
  /** What the project holds. */
  readonly children: ReactNode;
}

/**
 * The home page of a project: its name, what it is about, and what it holds. The project itself is changed in its
 * settings alone, so that the page is the same for who only reads it.
 */
export function ProjectHome({
  project,
  now,
  onOpenPin,
  children,
}: ProjectHomeProps) {
  const { name, description } = project.details;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Mark name={name} colour={project.colour} size="large" />
        <h1 className={`selectable ${styles.name}`}>{name}</h1>
      </header>
      <Announcements
        workspaceId={project.workspaceId}
        projectId={project.id}
        now={now}
      />
      {description && (
        <p className={`selectable ${styles.description}`}>{description}</p>
      )}
      <Pins
        workspaceId={project.workspaceId}
        projectId={project.id}
        onOpen={onOpenPin}
      />
      {children}
      <p className={styles.dates}>
        Started {sentenceMoment(project.createdAt, now)}, last changed{" "}
        {sentenceMoment(project.updatedAt, now)}
      </p>
    </div>
  );
}
