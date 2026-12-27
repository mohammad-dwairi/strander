import type { Text } from "@codemirror/state";

/** A part of one line of a file. */
export interface CodePlace {
  /** The number of the line, from 1. */
  readonly line: number;
  /** Where the part starts in the line, and where it ends. */
  readonly at: readonly [from: number, to: number];
}

/** Where a place is in a text, or the nearest there is: the text can be another one than the place was found in. */
export function placeIn(text: Text, { line, at }: CodePlace) {
  const { from, length } = text.line(Math.min(line, text.lines));
  return {
    from: from + Math.min(at[0], length),
    to: from + Math.min(at[1], length),
  };
}
