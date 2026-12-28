/** Which of the two states a line is in. */
export type DiffSide = "before" | "after";

/** Some lines of one side, counted from 1. */
export interface DiffLines {
  readonly side: DiffSide;
  readonly from: number;
  readonly to: number;
}
