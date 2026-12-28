import type { CanvasColour } from "../../../ipc/types/canvas-colour";
import type { Priority } from "../../../ipc/types/priority";
import type { TicketProperty } from "../../../ipc/types/ticket-property";
import type { TicketSummary } from "../../../ipc/types/ticket-summary";
import { grouped } from "./grouped";
import type { Work } from "./work";

export const priorities: readonly Priority[] = [
  "urgent",
  "high",
  "medium",
  "low",
];

/** What the board is parted by, from the top to the bottom. */
export type LaneKind = "none" | "epic" | "priority" | "label";

/** A part of the board from the left to the right. */
export interface Lane {
  readonly id: string;
  readonly name: string;
  readonly colour?: CanvasColour;
  readonly priority?: Priority;
  /** The epic that it is for, which its name leads to. */
  readonly epicId?: string;
  readonly tickets: readonly TicketSummary[];
}

export const priorityWords: Record<Priority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

const NONE = "none";

/** Parts tickets into lanes. One with nothing in it is not drawn. A ticket with several labels is in that of the first. */
export function lanesOf(
  { epics }: Work,
  tickets: readonly TicketSummary[],
  by: LaneKind,
): readonly Lane[] {
  if (by === "none") return [{ id: NONE, name: "All items", tickets }];
  const groups = grouped(tickets, (ticket) => laneOf(ticket, by) ?? NONE);
  const lane = (id: string, of: Omit<Lane, "id" | "tickets">): Lane => ({
    id,
    ...of,
    tickets: groups.get(id) ?? [],
  });
  const lanes =
    by === "epic"
      ? [
          ...epics.map(({ id, title, colour }) =>
            lane(id, { name: title, colour: colour ?? undefined, epicId: id }),
          ),
          lane(NONE, { name: "No epic" }),
        ]
      : by === "priority"
        ? priorities.map((priority) =>
            lane(priority, { name: priorityWords[priority], priority }),
          )
        : [
            ...[...groups.keys()]
              .filter((label) => label !== NONE)
              .toSorted((a, b) => a.localeCompare(b))
              .map((label) => lane(label, { name: label.slice(LABEL.length) })),
            lane(NONE, { name: "No label" }),
          ];
  return lanes.filter(({ tickets }) => tickets.length > 0);
}

/** Before the id of the lane of a label, so that no label is taken for the lane without one. */
const LABEL = "label:";

const laneOf = (
  { parentId, priority, labels }: TicketSummary,
  by: Exclude<LaneKind, "none">,
) =>
  by === "epic"
    ? parentId
    : by === "priority"
      ? priority
      : labels.length > 0
        ? LABEL + labels[0]
        : undefined;

/** What changes about a ticket that goes into another lane. */
export function changeForLane(
  ticket: TicketSummary,
  laneId: string,
  by: LaneKind,
): readonly TicketProperty[] {
  if (by === "none" || (laneOf(ticket, by) ?? NONE) === laneId) return [];
  switch (by) {
    case "epic":
      return [{ name: "epic", value: laneId === NONE ? null : laneId }];
    case "priority":
      return [{ name: "priority", value: laneId as Priority }];
    case "label": {
      if (laneId === NONE) return [{ name: "labels", value: [] }];
      const label = laneId.slice(LABEL.length);
      // The label of the lane that it leaves goes, and the others stay behind the new one.
      const others = ticket.labels.slice(1).filter((other) => other !== label);
      return [{ name: "labels", value: [label, ...others] }];
    }
  }
}
