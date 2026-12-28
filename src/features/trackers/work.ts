import type { Board } from "../../ipc/types/Board";
import type { CanvasColour } from "../../ipc/types/CanvasColour";
import type { Column } from "../../ipc/types/Column";
import type { Priority } from "../../ipc/types/Priority";
import type { Sprint } from "../../ipc/types/Sprint";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { TicketSpot } from "../../ipc/types/TicketSpot";
import type { TicketSummary } from "../../ipc/types/TicketSummary";

export const priorities: readonly Priority[] = [
  "urgent",
  "high",
  "medium",
  "low",
];

/** What the board is parted by, from the top to the bottom. */
export type LaneKind = "none" | "epic" | "priority" | "label";

/** Whether it is on the board and in the backlog itself: an epic goes over many, and a subtask is in its ticket. */
export const isWork = ({ kind }: TicketSummary) =>
  kind !== "epic" && kind !== "subtask";

const sum = (numbers: readonly number[]) =>
  numbers.reduce((all, one) => all + one, 0);

export const pointsOf = (tickets: readonly TicketSummary[]) =>
  sum(tickets.map(({ points }) => points ?? 0));

function grouped<Key, One>(all: readonly One[], keyOf: (one: One) => Key) {
  const groups = new Map<Key, One[]>();
  for (const one of all) {
    const key = keyOf(one);
    const group = groups.get(key);
    if (group) group.push(one);
    else groups.set(key, [one]);
  }
  return groups;
}

/** A tracker as its views ask for it. */
export type Work = ReturnType<typeof workOf>;

/** Makes the questions of the views about a tracker short, and each answer quick for one with thousands of tickets. */
export function workOf({ tracker, sprints, tickets }: Board) {
  const { columns } = tracker;
  const columnById = new Map(columns.map((column) => [column.id, column]));
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const sprintById = new Map(sprints.map((sprint) => [sprint.id, sprint]));
  const parts = grouped(tickets, ({ parentId }) => parentId);
  const open = sprints.filter(({ state }) => state !== "finished");

  const columnOf = ({ columnId }: TicketSummary) =>
    columnById.get(columnId) ?? columns[0];
  const isDone = (ticket: TicketSummary) => columnOf(ticket).meaning === "done";

  return {
    tracker,
    columns,
    tickets,
    /** Everything that is on the board or in the backlog, in the order of the person. */
    work: tickets.filter(isWork),
    epics: tickets.filter(({ kind }) => kind === "epic"),
    /** Every label that something has, by its name. */
    labels: [...new Set(tickets.flatMap(({ labels }) => labels))].toSorted(
      (a, b) => a.localeCompare(b),
    ),
    running: open.find(({ state }) => state === "running"),
    /** The sprint that runs and the ones that are planned, the oldest first. */
    openSprints: open,
    planned: open.filter(({ state }) => state === "planned"),
    /** The last one first. */
    finished: sprints.filter(({ state }) => state === "finished").toReversed(),

    ticket: (id?: string | null) => (id ? byId.get(id) : undefined),
    keyOf: ({ number }: TicketSummary) => `${tracker.key}-${number}`,
    columnOf,
    isDone,
    /** The subtasks of a ticket, or the tickets of an epic. */
    partsOf: ({ id }: TicketSummary) => parts.get(id) ?? [],
    epicOf: (ticket: TicketSummary) =>
      isWork(ticket) && ticket.parentId ? byId.get(ticket.parentId) : undefined,
    /** The sprint that it is in, unless that one is finished: what was not done in it waits in the backlog again. */
    sprintOf({ sprintId }: TicketSummary): Sprint | undefined {
      const sprint = sprintId ? sprintById.get(sprintId) : undefined;
      return sprint?.state === "finished" ? undefined : sprint;
    },
    /** The first column that means the same, which is where a box that is ticked puts a subtask. */
    columnFor: (meaning: Column["meaning"]) =>
      columns.find((column) => column.meaning === meaning) ?? columns[0],
  };
}

/** What has to be done for a ticket: what is in an epic, or itself. Without a ticket it is all that is in a tracker. */
export function workIn(work: Work, ticket?: TicketSummary) {
  if (!ticket) return work.work;
  const parts = ticket.kind === "epic" ? work.partsOf(ticket) : [];
  return parts.length > 0 ? parts : [ticket];
}

/** How much of some work is done. */
export const progressOf = (
  { isDone }: Work,
  tickets: readonly TicketSummary[],
) => ({ done: tickets.filter(isDone).length, count: tickets.length });

/** The ticket whose key stands in one of the texts, such as `pay-12` in the name of a branch. An earlier text goes first. */
export function namedTicket(works: readonly Work[], texts: readonly string[]) {
  for (const text of texts)
    for (const [, key, number] of text.matchAll(
      /(?<![a-z0-9])([a-z][a-z0-9]*)-(\d+)(?![a-z0-9])/gi,
    )) {
      const work = works.find(
        ({ tracker }) => tracker.key === key.toUpperCase(),
      );
      const ticket = work?.tickets.find((one) => one.number === Number(number));
      if (work && ticket)
        return { trackerId: work.tracker.id, ticketId: ticket.id };
    }
}

/** The tickets with every word in their key or their title. */
export function found(
  { keyOf }: Work,
  tickets: readonly TicketSummary[],
  words: string,
) {
  const all = words.toLowerCase().split(/\s+/).filter(Boolean);
  if (all.length === 0) return tickets;
  return tickets.filter((ticket) => {
    const text = `${keyOf(ticket)} ${ticket.title}`.toLowerCase();
    return all.every((word) => text.includes(word));
  });
}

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

/** The first letters of a name as the key of a tracker, such as "PAY" for "Payments" and "WAO" for "What about orders". */
export function keyFor(name: string) {
  const words =
    name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toUpperCase()
      .match(/[A-Z0-9]+/g) ?? [];
  const letters =
    words.length > 2
      ? words.map((word) => word[0]).join("")
      : words.join("").slice(0, 3);
  return letters.replace(/^[0-9]+/, "").slice(0, MOST_KEY);
}

export const MOST_KEY = 6;

/** What a person typed for a key, without what none can have. */
export const cleanKey = (typed: string) =>
  typed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .slice(0, MOST_KEY);

export const isKey = (key: string) => /^[A-Z][A-Z0-9]{1,5}$/.test(key);

/** "1 item" and "2 items". */
export const count = (number: number, one = "item") =>
  `${number} ${one}${number === 1 ? "" : "s"}`;
