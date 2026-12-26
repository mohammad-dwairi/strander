import type { Project } from "../../ipc/types/Project";
import styles from "./ProjectMark.module.css";
import { initialsOf } from "./words";

export interface ProjectMarkProps {
  readonly project: Project;
  readonly size: "small" | "medium" | "large";
}

/** The project's initials on its colour, always beside its name. */
export function ProjectMark({ project, size }: ProjectMarkProps) {
  return (
    <span
      aria-hidden
      data-colour={project.colour}
      className={`${styles.mark} ${styles[size]}`}
    >
      {initialsOf(project.details.name)}
    </span>
  );
}
