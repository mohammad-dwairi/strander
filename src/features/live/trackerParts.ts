import type { ColumnMeaning } from "../../ipc/types/ColumnMeaning";
import { isWork, type Work } from "../trackers/work";

/** How many tickets a live part has. All of them are in the tracker. */
const MOST = 5;

const order: Record<ColumnMeaning, number> = { doing: 0, "to-do": 1, done: 2 };

/**
 * What a document shows of a tracker: the sprint that runs, or everything when none does, and first what somebody is
 * at.
 */
export function partsOfTracker(work: Work) {
  const { running, tracker } = work;
  const sprint = tracker.details.usesSprints ? running : undefined;
  const tickets = work.tickets.filter(
    (ticket) => isWork(ticket) && (!sprint || ticket.sprintId === sprint.id),
  );
  const open = tickets
    .filter((ticket) => !work.isDone(ticket))
    .toSorted(
      (one, other) =>
        order[work.columnOf(one).meaning] - order[work.columnOf(other).meaning],
    );
  const shown = open.slice(0, MOST);
  return {
    sprint,
    shown,
    more: open.length - shown.length,
    done: tickets.length - open.length,
    count: tickets.length,
  };
}

/** What a tracker has beside the tickets that are shown, in words, or nothing when these are all. */
export function restWords({
  shown,
  more,
  done,
  count,
}: Pick<
  ReturnType<typeof partsOfTracker>,
  "shown" | "more" | "done" | "count"
>) {
  if (count === 0) return "Nothing is in it yet.";
  if (shown.length === 0) return `All ${count} are done.`;
  const parts = [more > 0 && `${more} more to do`, done > 0 && `${done} done`];
  return parts.filter(Boolean).join(", and ");
}
