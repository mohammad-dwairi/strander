import { Button as RowButton } from "react-aria-components";
import { IconButton } from "../../../components/controls";
import type { TrackerSummary } from "../../../ipc/types/tracker-summary";
import { TrackerIcon } from "../../../records/tracker";
import styles from "../../items/list/item-list.module.css";
import { trackerNote } from "./trackers-panel";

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
        <IconButton icon="plus" label="New tracker" onPress={onNew} />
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
