import { Icon, type IconName } from "../../components/controls";
import type { TicketKind } from "../../ipc/types/ticket-kind";
import styles from "./marks.module.css";
import { ticketWords } from "./ticket-words";

const icons: Record<TicketKind, IconName> = {
  story: "bookmark",
  task: "task",
  bug: "bug",
  epic: "bolt",
  subtask: "subtask",
};

/** What a ticket is, as an icon in the colour of its kind. */
export function KindMark({ kind }: { readonly kind: TicketKind }) {
  return (
    <span
      role="img"
      aria-label={ticketWords[kind]}
      data-ticket={kind}
      className={styles.kind}
    >
      <Icon name={icons[kind]} />
    </span>
  );
}
