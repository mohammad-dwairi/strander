/** A place that the person was at: something with a tab, or a home page. */
export interface Stop {
  /** Nothing for the workspace itself. */
  readonly projectId?: string;
  /** The id of the tab, or nothing for the home page. */
  readonly itemId?: string;
  /** The line of the cursor when the person left, in a file with code. */
  readonly line?: number;
}

/** The places that the person was at, the oldest first, and which of them is on screen. */
export interface History {
  readonly stops: readonly Stop[];
  readonly at: number;
}

/** How many places are kept. The oldest ones go. */
const MOST = 100;

export const historyFrom = (stop: Stop): History => ({ stops: [stop], at: 0 });

export const isSamePlace = (one: Stop, other: Stop) =>
  one.projectId === other.projectId && one.itemId === other.itemId;

/** Goes on to another place. What was ahead is gone then, as in a browser. */
export function goneTo({ stops, at }: History, stop: Stop): History {
  const next = [...stops.slice(0, at + 1), stop].slice(-MOST);
  return { stops: next, at: next.length - 1 };
}

/** Keeps the line that the person is on, for when they come back. Without one, nothing changes. */
export const withLine = (history: History, line?: number): History =>
  line === undefined
    ? history
    : {
        ...history,
        stops: history.stops.map((stop, index) =>
          index === history.at ? { ...stop, line } : stop,
        ),
      };

/** Goes one place back or forward, or stays at the end. */
export const stepped = (history: History, by: -1 | 1): History =>
  history.stops[history.at + by]
    ? { ...history, at: history.at + by }
    : history;

/** Leaves out the places that are gone, but never the one on screen, and what is then twice in a row. */
export function without(
  { stops, at }: History,
  isGone: (stop: Stop) => boolean,
): History {
  const left: Stop[] = [];
  let next = 0;
  stops.forEach((stop, index) => {
    if (index !== at && isGone(stop)) return;
    const before = left.at(-1);
    const isTwice =
      before && isSamePlace(before, stop) && before.line === stop.line;
    if (!isTwice) left.push(stop);
    if (index === at) next = left.length - 1;
  });
  return { stops: left, at: next };
}
