import { Button as RowButton } from "react-aria-components";
import { Button } from "../../components/Button";
import type { TrackerSummary } from "../../ipc/types/TrackerSummary";
import styles from "../items/ItemList.module.css";
import { TrackerIcon } from "./Marks";
import { trackerNote } from "./TrackersPanel";

export interface TrackerListProps {
  /** Nothing until they are read. */
  readonly trackers?: readonly TrackerSummary[];
  readonly onOpen: (id: string) => void;
  readonly onNew: () => void;
}

/** The trackers of a project on its home page, which is a shortcut to them. */
export function TrackerList({ trackers, onOpen, onNew }: TrackerListProps) {
  if (!trackers) return null;
  return (
    <section>
      <header className={styles.header}>
        <h2 className={styles.label}>Trackers</h2>
        <Button icon="plus" onPress={onNew}>
          New tracker
        </Button>
      </header>
      {trackers.length === 0 ? (
        <p className={styles.nothing}>No trackers yet.</p>
      ) : (
        <ul aria-label="Trackers" className={styles.list}>
          {trackers.map((summary) => {
            const { id, details } = summary.tracker;
            return (
              <li key={id}>
                <RowButton className={styles.row} onPress={() => onOpen(id)}>
                  <TrackerIcon />
                  <span className={styles.title}>{details.name}</span>
                  <span className={styles.when}>{trackerNote(summary)}</span>
                </RowButton>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
