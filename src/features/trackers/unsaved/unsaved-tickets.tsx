import { useSyncExternalStore } from "react";
import type { TicketWritings } from "../../../records/tracker";
import styles from "../../items/actions/item-actions.module.css";

/** Names the tickets that could not be saved, also when they are not on screen. */
export function UnsavedTickets({
  writings,
}: {
  readonly writings: TicketWritings;
}) {
  const all = useSyncExternalStore(writings.subscribe, writings.all);
  const failed = [...all.values()].filter(({ error }) => error);
  if (failed.length === 0) return null;
  return (
    <span className={styles.unsaved}>
      Not saved: {failed.map(({ saved }) => saved.title).join(", ")}
    </span>
  );
}
