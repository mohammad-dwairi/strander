import type { IconName } from "../../../components/controls";
import type { ActionId } from "../../../components/keymap";
import type { Shape } from "../../../ipc/types/shape";
import { shapeName } from "../../../records/canvas";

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
  /** What takes it by a key. Its first one is that of most whiteboards. */
  readonly action: ActionId;
}

/** The tools that are always in sight, in the parts of the bar. */
export const tools: readonly (readonly ToolWords[])[] = [
  [
    { id: "select", icon: "cursor", label: "Select", action: "canvasSelect" },
    { id: "hand", icon: "hand", label: "Hand", action: "canvasHand" },
  ],
  [
    { id: "card", icon: "card", label: "Add a card", action: "canvasCard" },
    { id: "page", icon: "sheet", label: "Add a sheet", action: "canvasSheet" },
    { id: "process", icon: "step", label: "Add a step", action: "canvasStep" },
    {
      id: "decision",
      icon: "decision",
      label: "Add a decision",
      action: "canvasDecision",
    },
    {
      id: "terminal",
      icon: "pill",
      label: "Add a start or end",
      action: "canvasEnd",
    },
    { id: "line", icon: "arrow", label: "Draw a line", action: "canvasLine" },
    { id: "group", icon: "group", label: "Add a group", action: "canvasGroup" },
  ],
];

const byAction = new Map<ActionId, Tool>(
  tools.flat().map(({ id, action }) => [action, id]),
);

export const toolOf = (action: ActionId) => byAction.get(action);

const names = { card: "Card", page: "Sheet", group: "Group" };

/** What the pointer does now, for a tool whose use is not seen. */
export function tipOf(tool: Tool) {
  if (tool === "line") return "Drag from one card to another.";
  if (!isMaking(tool)) return undefined;
  const name = names[tool as keyof typeof names] ?? shapeName(tool as Shape);
  return `${name}: click to place it, or drag to say how large. ↩ finds a free spot.`;
}
