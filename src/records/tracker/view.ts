import type { LaneKind, Work } from "./work";

/** How the person looks at a tracker. It stays while they are elsewhere in the window. */
export interface TrackerView {
  /** The board, or the lists of the same. Nothing until the person chooses one. */
  readonly shows?: "board" | "lists";
  readonly lanes: LaneKind;
  /** The lanes that show nothing but their name. */
  readonly closed: readonly string[];
  readonly find: string;
  /** The ticket that is open beside it. */
  readonly besideId?: string;
}

export const firstView: TrackerView = { lanes: "none", closed: [], find: "" };

/** A tracker with sprints begins where the work is: on the board while one runs, and else where the next is planned. */
export const isBoard = ({ shows }: TrackerView, { tracker, running }: Work) =>
  shows ? shows === "board" : !tracker.details.usesSprints || !!running;
