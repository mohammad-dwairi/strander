import type { ColumnMeaning } from "../../../ipc/types/column-meaning";
import type { TicketSummary } from "../../../ipc/types/ticket-summary";
import { isWork, progressOf, type Work } from "../../../records/tracker";

/** What a document can show of a tracker, as the link says it: `strander://tracker/…?show=open`. */
const views = {
  open: { name: "Everything open", none: "Nothing is open." },
  "under-way": { name: "Under way", none: "Nothing is under way." },
  done: { name: "Done", none: "Nothing is done yet." },
  bugs: { name: "Open bugs", none: "There is no open bug." },
  backlog: { name: "Backlog", none: "The backlog is empty." },
  progress: { name: "Progress", none: "There is no epic with work in it." },
} as const;

export type TrackerView = keyof typeof views;

const SHOW = /([?&])show=([^&#]*)(&?)/;

/** What a link asks for, or nothing for the short form, which one that nobody knows has too. */
export function viewIn(href: string): TrackerView | undefined {
  const asked = SHOW.exec(href)?.[2];
  return Object.hasOwn(views, asked ?? "") ? (asked as TrackerView) : undefined;
}

/** The address with another view, or with none. */
export function withView(href: string, view?: TrackerView) {
  const [, before, part] =
    /^([^#]*)(.*)$/s.exec(
      href.replace(SHOW, (_, sign: string, __, next: string) =>
        next ? sign : "",
      ),
    ) ?? [];
  if (!view) return `${before}${part}`;
  return `${before}${before.includes("?") ? "&" : "?"}show=${view}${part}`;
}

export const noneOf = (view: TrackerView) => views[view].none;

export const viewName = (view?: TrackerView) =>
  view ? views[view].name : "In short";

/** The views that say something about a tracker: without sprints there is no backlog, and without epics nothing to compare. */
export const viewsOf = ({ tracker, epics }: Work) =>
  (Object.keys(views) as TrackerView[]).filter(
    (view) =>
      (view !== "backlog" || tracker.details.usesSprints) &&
      (view !== "progress" || epics.length > 0),
  );

/** How many tickets a live part has in short, and when the person asked for more. All of them are in the tracker. */
const FEW = 5;

const MOST = 25;

const order: Record<ColumnMeaning, number> = { doing: 0, "to-do": 1, done: 2 };

/**
 * What a document shows of a tracker: the sprint that runs, or everything when none does, and first what somebody is
 * at. Bugs and the backlog are those of the whole tracker.
 */
export function partsOfTracker(work: Work, view?: TrackerView) {
  const { running, tracker } = work;
  const isOfAll = view === "bugs" || view === "backlog";
  const sprint = tracker.details.usesSprints && !isOfAll ? running : undefined;
  const tickets = work.tickets.filter(
    (ticket) => isWork(ticket) && (!sprint || ticket.sprintId === sprint.id),
  );
  const meaning = (ticket: TicketSummary) => work.columnOf(ticket).meaning;
  const isShown = (ticket: TicketSummary) => {
    switch (view) {
      case "done":
        return work.isDone(ticket);
      case "under-way":
        return meaning(ticket) === "doing";
      case "bugs":
        return ticket.kind === "bug" && !work.isDone(ticket);
      case "backlog":
        return !work.sprintOf(ticket) && !work.isDone(ticket);
      default:
        return !work.isDone(ticket);
    }
  };
  const found = tickets
    .filter(isShown)
    .toSorted((one, other) => order[meaning(one)] - order[meaning(other)]);
  const shown = found.slice(0, view ? MOST : FEW);
  return {
    sprint,
    shown,
    more: found.length - shown.length,
    done: tickets.filter(work.isDone).length,
    count: tickets.length,
  };
}

/** How far each epic is that has something in it, and what is in none, the ones that are not done first. */
export function epicsOf(work: Work) {
  const loose = work.work.filter((ticket) => !work.epicOf(ticket));
  const epics = [
    ...work.epics.map((epic) => ({
      id: epic.id,
      key: work.keyOf(epic),
      name: epic.title,
      ...progressOf(work, work.partsOf(epic)),
    })),
    { id: "none", key: "", name: "No epic", ...progressOf(work, loose) },
  ].filter(({ count }) => count > 0);
  return epics.length === 1 && loose.length > 0
    ? []
    : epics.toSorted(
        (one, other) =>
          Number(one.done === one.count) - Number(other.done === other.count),
      );
}

/** What a tracker has beside the tickets that are shown, in words, or nothing when these are all. */
export function restWords(
  {
    shown,
    more,
    done,
    count,
  }: Pick<
    ReturnType<typeof partsOfTracker>,
    "shown" | "more" | "done" | "count"
  >,
  view?: TrackerView,
) {
  if (view && shown.length === 0) return views[view].none;
  if (view) return more > 0 ? `${more} more` : "";
  if (count === 0) return "Nothing is in it yet.";
  if (shown.length === 0) return `All ${count} are done.`;
  const parts = [more > 0 && `${more} more to do`, done > 0 && `${done} done`];
  return parts.filter(Boolean).join(", and ");
}
