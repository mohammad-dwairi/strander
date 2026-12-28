import type { TicketProperty } from "../../../ipc/types/ticket-property";
import type { TicketSpot } from "../../../ipc/types/ticket-spot";
import type { TicketSummary } from "../../../ipc/types/ticket-summary";
import type { Work } from "./work";

/**
 * Where a ticket goes that is put into a list, with `at` others of the list before it. The list can be a part of the whole
 * order, so at its end the ticket goes right behind the last one. Nothing when it stands there already, or when nothing
 * else is in the list to stand beside.
 */
export function spotIn(
  { tickets }: Work,
  list: readonly TicketSummary[],
  id: string,
  at: number,
): TicketSpot | null {
  if (list.findIndex((ticket) => ticket.id === id) === at) return null;
  const beside = list.filter((ticket) => ticket.id !== id);
  if (beside[at]) return { beforeId: beside[at].id };
  const last = beside.at(-1);
  if (!last) return null;
  const others = tickets.filter((ticket) => ticket.id !== id);
  return { beforeId: others[others.indexOf(last) + 1]?.id ?? null };
}

/** A list of the board or of the backlog that a ticket can be put into. */
export interface Target {
  readonly id: string;
  readonly tickets: readonly TicketSummary[];
  /** What else changes about a ticket that is put into it. */
  readonly change: (ticket: TicketSummary) => readonly TicketProperty[];
}

/** What is changed when a ticket is put into a target, or nothing when that is what it is already. */
export function moveInto(work: Work, target: Target, id: string, at: number) {
  const ticket = work.ticket(id);
  if (!ticket) return undefined;
  const properties = target.change(ticket);
  const spot = spotIn(work, target.tickets, id, at);
  return properties.length > 0 || spot ? { properties, spot } : undefined;
}

/** The ticket with other choices, as the core makes it of them. */
export const withProperties = (
  ticket: TicketSummary,
  properties: readonly TicketProperty[],
): TicketSummary =>
  properties.reduce((ticket, { name, value }) => {
    const key = (
      { column: "columnId", epic: "parentId", sprint: "sprintId" } as Partial<
        Record<string, string>
      >
    )[name];
    return { ...ticket, [key ?? name]: value };
  }, ticket);

/** The tickets with one of them before another, or at the end when that is null. */
export function withSpot(
  tickets: readonly TicketSummary[],
  id: string,
  { beforeId }: TicketSpot,
): readonly TicketSummary[] {
  const ticket = tickets.find((other) => other.id === id);
  if (!ticket || id === beforeId) return tickets;
  const others = tickets.filter((other) => other !== ticket);
  const at = others.findIndex((other) => other.id === beforeId);
  return at < 0 ? [...others, ticket] : others.toSpliced(at, 0, ticket);
}

/** Puts a ticket as the core gave it among the others, by its place. The ones with the same place stay as they are. */
export function withTicket(
  tickets: readonly TicketSummary[],
  ticket: TicketSummary,
): readonly TicketSummary[] {
  const isKnown = tickets.some(({ id }) => id === ticket.id);
  return (
    isKnown
      ? tickets.map((other) => (other.id === ticket.id ? ticket : other))
      : [...tickets, ticket]
  ).toSorted((a, b) => (a.place < b.place ? -1 : a.place > b.place ? 1 : 0));
}
