import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { FindMenu } from "../../components/FindMenu";
import type { CommandError } from "../../ipc/types/CommandError";
import type { TicketKind } from "../../ipc/types/TicketKind";
import { errorWords } from "../words";
import styles from "./TicketField.module.css";
import { KindMark } from "./Marks";
import { useTrackers, useWork } from "./queries";
import { namedTicket } from "./work";

/** An item of a tracker, by its ids. */
export interface TicketRef {
  readonly trackerId: string;
  readonly ticketId: string;
}

interface TicketRow {
  readonly id: string;
  readonly name: string;
  readonly kind: TicketKind;
  readonly trackerId: string;
}

interface TicketRows {
  /** Every item of the project, the ones that are not done first. */
  readonly rows: readonly TicketRow[];
  /** The one whose key stands in the texts. */
  readonly named?: TicketRef;
  readonly error?: CommandError;
}

/** The items of all trackers of a project, and which one of them the texts name, the first of these before the others. */
export function useTicketRows(
  { workspaceId, projectId }: { workspaceId: string; projectId: string },
  texts: readonly string[],
): TicketRows {
  const trackers = useTrackers(workspaceId, projectId);
  const { works, error } = useWork(
    (trackers.data ?? []).map(({ tracker }) => ({
      workspaceId,
      projectId,
      id: tracker.id,
    })),
  );
  const all = [...works.values()];
  const rows = all.flatMap((work) =>
    work.tickets.map((ticket) => ({
      id: ticket.id,
      name: `${work.keyOf(ticket)} ${ticket.title}`,
      kind: ticket.kind,
      trackerId: work.tracker.id,
      isDone: work.isDone(ticket),
    })),
  );
  return {
    rows: [
      ...rows.filter(({ isDone }) => !isDone),
      ...rows.filter(({ isDone }) => isDone),
    ],
    named: namedTicket(all, texts),
    error,
  };
}

export interface TicketFieldProps {
  readonly tickets: TicketRows;
  readonly chosen?: TicketRef;
  /** Null when none is wanted. */
  readonly onChange: (ticket: TicketRef | null) => void;
}

/** The item of a tracker that something is about, if any. It is not there in a project without items. */
export function TicketField({ tickets, chosen, onChange }: TicketFieldProps) {
  const { rows, error } = tickets;
  const row = rows.find(({ id }) => id === chosen?.ticketId);
  if (error) return <Banner>{errorWords(error)}</Banner>;
  if (rows.length === 0) return null;
  return (
    <div className={styles.field}>
      <span className={styles.label}>Item of a tracker</span>
      <div className={styles.row}>
        {row && (
          <>
            <KindMark kind={row.kind} />
            <span className={styles.name}>{row.name}</span>
          </>
        )}
        <FindMenu
          label="Item of a tracker"
          placement="bottom start"
          trigger={
            <Button kind="quiet" aria-label={row && "Link another item"}>
              {row ? "Change…" : "Link an item of a tracker…"}
            </Button>
          }
          rows={rows.map(({ id, name, kind }) => ({
            id,
            name,
            icon: <KindMark kind={kind} />,
            isCurrent: id === row?.id,
          }))}
          onPick={(ticketId) => {
            const picked = rows.find(({ id }) => id === ticketId);
            if (picked) onChange({ trackerId: picked.trackerId, ticketId });
          }}
        />
        {row && (
          <Button
            kind="quiet"
            aria-label="Link no item"
            onPress={() => onChange(null)}
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
