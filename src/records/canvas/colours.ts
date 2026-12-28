import type { CanvasColour } from "../../ipc/types/canvas-colour";

export const colours: readonly {
  readonly id: CanvasColour;
  readonly name: string;
}[] = [
  { id: "red", name: "Red" },
  { id: "orange", name: "Orange" },
  { id: "yellow", name: "Yellow" },
  { id: "green", name: "Green" },
  { id: "cyan", name: "Cyan" },
  { id: "purple", name: "Purple" },
];
