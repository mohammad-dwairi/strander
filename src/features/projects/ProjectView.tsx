import { type FormEvent, useState } from "react";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { NumberField } from "../../components/Fields";
import type { Measure } from "../../ipc/types/Measure";
import type { Project } from "../../ipc/types/Project";
import { ProgressBar } from "./ProgressBar";
import styles from "./ProjectView.module.css";
import { useChangeProject } from "./queries";
import { errorWords, measureStory, numberWords, sentenceMoment } from "./words";

export interface ProjectViewProps {
  readonly project: Project;
  readonly now: Date;
  readonly onEdit: () => void;
}

/** One project: its goal, and how far it is. */
export function ProjectView({ project, now, onEdit }: ProjectViewProps) {
  const { goal } = project.details;
  return (
    <div className={styles.page}>
      <h1 className={`selectable ${styles.goal}`}>{goal.statement}</h1>
      {goal.measure ? (
        <Progress project={project} measure={goal.measure} />
      ) : (
        <div className={styles.unmeasured}>
          <p>This goal has no number yet, so Home shows it without progress.</p>
          <Button onPress={onEdit}>Track it with a number</Button>
        </div>
      )}
      <p className={styles.dates}>
        Started {sentenceMoment(project.createdAt, now)}, last changed{" "}
        {sentenceMoment(project.updatedAt, now)}
      </p>
    </div>
  );
}

function Progress({
  project,
  measure,
}: {
  readonly project: Project;
  readonly measure: Measure;
}) {
  const unit = measure.unit ?? "";
  return (
    <section aria-label="Progress" className={styles.progress}>
      <p className={styles.story}>{measureStory(measure)}</p>
      <ProgressBar measure={measure} />
      <p className={styles.ends}>
        <span>
          Started at {numberWords(measure.start)} {unit}
        </span>
        <span>
          Target {numberWords(measure.target)} {unit}
        </span>
      </p>
      {/* A new revision brings the number that is there now. */}
      <Update key={project.revision} project={project} measure={measure} />
    </section>
  );
}

/** Says where the goal is now. */
function Update({
  project: { id, revision, details },
  measure,
}: {
  readonly project: Project;
  readonly measure: Measure;
}) {
  const [current, setCurrent] = useState(measure.current);
  const change = useChangeProject();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (change.isPending || Number.isNaN(current)) return;
    if (current === measure.current) return;
    const goal = { ...details.goal, measure: { ...measure, current } };
    change.mutate({ id, revision, details: { ...details, goal } });
  };
  return (
    <>
      <form onSubmit={submit} className={styles.update}>
        <NumberField
          label="Now at"
          value={current}
          onChange={setCurrent}
          minValue={-1e12}
          maxValue={1e12}
        />
        <Button type="submit" isPending={change.isPending}>
          Update
        </Button>
      </form>
      {change.error && <Banner>{errorWords(change.error)}</Banner>}
    </>
  );
}
