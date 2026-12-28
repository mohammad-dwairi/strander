import type { IconName } from "../../components/Icon";
import type { Shape } from "../../ipc/types/Shape";
import { shapeName } from "./shapes";

/** What a new thing on the board is. */
export type Made = "card" | "page" | "group" | Shape;
/** What the pointer does on the board: it chooses and moves, takes the board along, draws a line, or makes something. */
export type Tool = "select" | "hand" | "line" | Made;

export const isMaking = (tool: Tool): tool is Made =>
  tool !== "select" && tool !== "hand" && tool !== "line";

export interface ToolWords {
  readonly id: Tool;
  readonly icon: IconName;
  readonly label: string;
  /** The key for it, which most whiteboards have for the same. */
  readonly key: string;
}

/** The tools that are always in sight, in the parts of the bar. */
export const tools: readonly (readonly ToolWords[])[] = [
  [
    { id: "select", icon: "cursor", label: "Select", key: "V" },
    { id: "hand", icon: "hand", label: "Hand", key: "H" },
  ],
  [
    { id: "card", icon: "card", label: "Add a card", key: "N" },
    { id: "page", icon: "sheet", label: "Add a sheet", key: "P" },
    { id: "process", icon: "step", label: "Add a step", key: "R" },
    { id: "decision", icon: "decision", label: "Add a decision", key: "D" },
    { id: "terminal", icon: "pill", label: "Add a start or end", key: "O" },
    { id: "line", icon: "arrow", label: "Draw a line", key: "A" },
    { id: "group", icon: "group", label: "Add a group", key: "F" },
  ],
];

const byKey = new Map(
  tools.flat().map(({ id, key }) => [key.toLowerCase(), id]),
);
// Where a card is a text, T is the key for it.
byKey.set("t", "card");
export const toolOfKey = (letter: string) => byKey.get(letter);

/** The letter of a key. On a keyboard for another script it is the one that is at its place on a Latin one. */
export const letterOf = ({
  key,
  code,
}: {
  readonly key: string;
  readonly code: string;
}) =>
  (/^[^\p{ASCII}]$/u.test(key) ? code.replace(/^Key/, "") : key).toLowerCase();

const names = { card: "Card", page: "Sheet", group: "Group" };

/** What the pointer does now, for a tool whose use is not seen. */
export function tipOf(tool: Tool) {
  if (tool === "line") return "Drag from one card to another.";
  if (!isMaking(tool)) return undefined;
  const name = names[tool as keyof typeof names] ?? shapeName(tool as Shape);
  return `${name}: click to place it, or drag to say how large. ↩ finds a free spot.`;
}
