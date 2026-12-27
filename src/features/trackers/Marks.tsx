import { Icon, type IconName } from "../../components/Icon";
import type { ColumnMeaning } from "../../ipc/types/ColumnMeaning";
import type { Priority } from "../../ipc/types/Priority";
import type { TicketKind } from "../../ipc/types/TicketKind";
import styles from "./Marks.module.css";
import { ticketWords } from "./ticketWords";
import { priorityWords } from "./work";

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

export function TrackerIcon() {
  return (
    <span className={styles.tracker}>
      <Icon name="tracker" />
    </span>
  );
}

/** How many of its three bars are lit. */
const bars: Record<Priority, number> = {
  urgent: 3,
  high: 3,
  medium: 2,
  low: 1,
};

/** A priority as bars that rise. Only the highest is said in words beside them, by who draws it. */
export function PriorityMark({ priority }: { readonly priority: Priority }) {
  return (
    <svg
      role="img"
      aria-label={`${priorityWords[priority]} priority`}
      data-priority={priority}
      className={styles.priority}
      width="14"
      height="14"
      viewBox="0 0 14 14"
    >
      {[0, 1, 2].map((bar) => (
        <rect
          key={bar}
          data-lit={bar < bars[priority] || undefined}
          x={1 + bar * 4.5}
          y={8 - bar * 3.5}
          width="3"
          height={5 + bar * 3.5}
          rx="1"
        />
      ))}
    </svg>
  );
}

export function Points({ points }: { readonly points: number }) {
  return (
    <span
      role="img"
      aria-label={`${points} ${points === 1 ? "point" : "points"}`}
      className={styles.points}
    >
      {points}
    </span>
  );
}

/** The name of a column, in the colour of what it means. */
export function StateWord({
  name,
  meaning,
}: {
  readonly name: string;
  readonly meaning: ColumnMeaning;
}) {
  return (
    <span data-meaning={meaning} className={styles.state}>
      {name}
    </span>
  );
}

/** The square in the colour of an epic. */
export function EpicDot({ colour }: { readonly colour?: string | null }) {
  return (
    <span
      aria-hidden
      data-colour={colour ?? undefined}
      className={styles.dot}
    />
  );
}
