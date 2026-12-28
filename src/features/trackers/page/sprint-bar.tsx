import { Button } from "../../../components/controls";
import type { Sprint } from "../../../ipc/types/sprint";
import {
  count,
  leftWords,
  pointsOf,
  type Work,
} from "../../../records/tracker";
import styles from "./tracker-page.module.css";

/** The sprint that runs, over its board: what it is for, how much is left of it, and how far it is. */
export function SprintBar({
  sprint: { id, number, details },
  work,
  today,
  onFinish,
}: {
  readonly sprint: Sprint;
  readonly work: Work;
  readonly today: string;
  readonly onFinish: () => void;
}) {
  const mine = work.work.filter(({ sprintId }) => sprintId === id);
  const done = mine.filter(work.isDone);
  // Without points it is the items that say how far it is.
  const all = pointsOf(mine);
  const [part, whole, words] = all
    ? [pointsOf(done), all, count(all, "point")]
    : [done.length, mine.length, count(mine.length)];
  return (
    <section aria-label={`Sprint ${number}`} className={styles.sprint}>
      <h2 className={styles.sprintName}>Sprint {number}</h2>
      <span className={`selectable ${styles.goal}`}>{details.goal}</span>
      {details.days && <span>{leftWords(details.days, today)}</span>}
      <svg
        aria-hidden
        width="90"
        height="5"
        viewBox="0 0 90 5"
        className={styles.progress}
      >
        <rect width="90" height="5" rx="2.5" />
        {part > 0 && (
          <rect
            data-meaning="done"
            width={Math.max(5, (90 * part) / whole)}
            height="5"
            rx="2.5"
          />
        )}
      </svg>
      <span>
        {part} of {words}
      </span>
      <Button onPress={onFinish}>Finish sprint…</Button>
    </section>
  );
}
