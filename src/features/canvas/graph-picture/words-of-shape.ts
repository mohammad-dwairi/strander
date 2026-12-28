import { widthOf } from "../../../components/diagram-text";
import type { Most } from "../../../records/canvas";

/** From the top of a line of words down to where they stand. */
export const BASE = 13.5;

/** How much is drawn in a text, so that no text holds the window. A larger one needs a canvas, where a person can look around. */
export const inText: Most = {
  parts: 100,
  lines: 200,
  place: "a diagram in a text",
};

/** Words cut off where their room ends. */
export function cut(words: string, room: number) {
  if (widthOf(words) <= room) return words;
  let end = words.length;
  while (end > 1 && widthOf(`${words.slice(0, end)}…`) > room) end -= 1;
  return `${words.slice(0, end)}…`;
}
