import { namedTicket, useTrackers, useWork } from "../../../records/tracker";
import type { TicketRows } from "./ticket-field";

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
