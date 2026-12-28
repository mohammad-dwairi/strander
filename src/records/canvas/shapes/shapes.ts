import type { Shape } from "../../../ipc/types/shape";

interface Kind {
  readonly id: Shape;
  readonly name: string;
}

/** The parts of a flowchart, which can take the place of each other. */
export const flowShapes: readonly Kind[] = [
  { id: "process", name: "Step" },
  { id: "terminal", name: "Start or end" },
  { id: "decision", name: "Decision" },
  { id: "data", name: "Input or output" },
  { id: "database", name: "Database" },
  { id: "circle", name: "Connector" },
  { id: "note", name: "Note" },
];

/** The parts of the diagrams of UML. */
export const umlShapes: readonly Kind[] = [
  { id: "class", name: "Class" },
  { id: "component", name: "Component" },
  { id: "actor", name: "Actor" },
  { id: "useCase", name: "Use case" },
  { id: "state", name: "State" },
  { id: "start", name: "Start" },
  { id: "end", name: "End" },
  { id: "fork", name: "Fork or join" },
];

export const table: Kind = { id: "entity", name: "Table" };

const names = new Map(
  [...flowShapes, ...umlShapes, table].map(({ id, name }) => [id, name]),
);

export const shapeName = (shape: Shape) => names.get(shape)!;

/** Whether a shape has rows below its name. */
export const hasRows = (shape: Shape) =>
  shape === "class" || shape === "entity";

/** Whether nothing is written on a shape, because its form says all. */
export const isBare = (shape: Shape) =>
  shape === "start" || shape === "end" || shape === "fork";
