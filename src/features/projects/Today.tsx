import { Button as RowButton } from "react-aria-components";
import { Button } from "../../components/Button";
import type { Project } from "../../ipc/types/Project";
import { ProgressBar } from "./ProgressBar";
import { ProjectMark } from "./ProjectMark";
import styles from "./Today.module.css";
import { dayWords, measureStory } from "./words";

export interface TodayProps {
  readonly projects: readonly Project[];
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  readonly onCreate: () => void;
}

/** Home: the day, and what each project is for and how far it is. */
export function Today({ projects, now, onOpen, onCreate }: TodayProps) {
  return (
    <div className={styles.page}>
      <h1 className={styles.day}>{dayWords(now)}</h1>
      {projects.length === 0 ? (
        <div className={styles.empty}>
          <p>You have no projects yet. Each one starts with a single goal.</p>
          <Button kind="primary" icon="plus" onPress={onCreate}>
            Create your first project
          </Button>
        </div>
      ) : (
        <ul aria-label="Projects" className={styles.projects}>
          {projects.map((project) => (
            <li key={project.id}>
              <Row project={project} onOpen={onOpen} />
            </li>
          ))}
        </ul>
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
      <ProjectMark project={project} size="large" />
      <span className={styles.words}>
        <span className={styles.goal}>{goal.statement}</span>
        <span className={styles.name}>{name}</span>
      </span>
      {goal.measure && (
        <span className={styles.measure}>
          <span className={styles.story}>{measureStory(goal.measure)}</span>
          <ProgressBar measure={goal.measure} />
        </span>
      )}
    </RowButton>
  );
}
