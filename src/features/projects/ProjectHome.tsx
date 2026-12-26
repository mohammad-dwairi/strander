import type { Project } from "../../ipc/types/Project";
import { Mark } from "../Mark";
import { sentenceMoment } from "../words";
import styles from "./ProjectHome.module.css";

export interface ProjectHomeProps {
  readonly project: Project;
  readonly now: Date;
}

/** The home page of a project: its name, and the one goal it is for. */
export function ProjectHome({ project, now }: ProjectHomeProps) {
  const { name, goal } = project.details;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Mark name={name} colour={project.colour} size="large" />
        <h1 className={`selectable ${styles.name}`}>{name}</h1>
      </header>
      <section aria-labelledby="goal">
        <h2 id="goal" className={styles.label}>
          Goal
        </h2>
        <p className={`selectable ${styles.goal}`}>{goal}</p>
      </section>
      <p className={styles.dates}>
        Started {sentenceMoment(project.createdAt, now)}, last changed{" "}
        {sentenceMoment(project.updatedAt, now)}
      </p>
    </div>
  );
}
