import { MenuItem } from "../../../components/controls";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { Shape } from "../../../ipc/types/shape";
import type { BoardActions } from "./board-actions";

type Relation = Pick<CanvasEdge, "fromEnd" | "toEnd" | "style"> & {
  readonly name: string;
};

/** How two classes are related, with the end that UML draws for it at the class that it is about. */
const classRelations: readonly Relation[] = [
  { name: "Association", fromEnd: "none", toEnd: "open", style: "solid" },
  { name: "Inheritance", fromEnd: "none", toEnd: "triangle", style: "solid" },
  {
    name: "Implementation",
    fromEnd: "none",
    toEnd: "triangle",
    style: "dashed",
  },
  { name: "Composition", fromEnd: "diamond", toEnd: "none", style: "solid" },
  {
    name: "Aggregation",
    fromEnd: "hollowDiamond",
    toEnd: "none",
    style: "solid",
  },
  { name: "Dependency", fromEnd: "none", toEnd: "open", style: "dashed" },
];

/** How many rows of two tables belong to each other. */
const tableRelations: readonly Relation[] = [
  { name: "One to one", fromEnd: "one", toEnd: "one", style: "solid" },
  {
    name: "One to none or one",
    fromEnd: "one",
    toEnd: "zeroOrOne",
    style: "solid",
  },
  {
    name: "One to one or more",
    fromEnd: "one",
    toEnd: "oneOrMore",
    style: "solid",
  },
  {
    name: "One to any number",
    fromEnd: "one",
    toEnd: "zeroOrMore",
    style: "solid",
  },
  {
    name: "Many to many",
    fromEnd: "zeroOrMore",
    toEnd: "zeroOrMore",
    style: "solid",
  },
];

/** What the selected lines can say, when all of them are between classes or all between tables. */
export function relationItems({ canvas, selected, onChange }: BoardActions) {
  const lines = canvas.edges.filter(({ id }) => selected.has(id));
  const shapes = new Map(
    canvas.nodes.map((node) => [
      node.id,
      node.type === "shape" ? node.shape : undefined,
    ]),
  );
  const join = (shape: Shape) =>
    lines.every(
      ({ fromNode, toNode }) =>
        shapes.get(fromNode) === shape && shapes.get(toNode) === shape,
    );
  const relations = join("class")
    ? classRelations
    : join("entity")
      ? tableRelations
      : undefined;
  return relations?.map(({ name, ...relation }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(
        ({ fromEnd, toEnd, style }) =>
          fromEnd === relation.fromEnd &&
          toEnd === relation.toEnd &&
          style === relation.style,
      )}
      onAction={() =>
        onChange({
          ...canvas,
          edges: canvas.edges.map((edge) =>
            selected.has(edge.id) ? { ...edge, ...relation } : edge,
          ),
        })
      }
    />
  ));
}
