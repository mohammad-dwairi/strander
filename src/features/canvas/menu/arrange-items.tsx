import { MenuItem, MenuLine } from "../../../components/controls";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { Alignment } from "../../../records/canvas";
import type { BoardActions } from "./board-actions";
import { ways } from "./colour-items";

export const alignments: readonly {
  readonly id: Alignment;
  readonly name: string;
}[] = [
  { id: "left", name: "Left" },
  { id: "centre", name: "Center" },
  { id: "right", name: "Right" },
  { id: "top", name: "Top" },
  { id: "middle", name: "Middle" },
  { id: "bottom", name: "Bottom" },
  { id: "row", name: "In a row" },
  { id: "column", name: "In a column" },
];

/** Which ends of the selected lines have an arrow, as items of a menu. */
export function directions({ canvas, selected, onChange }: BoardActions) {
  const lines = canvas.edges.filter(({ id }) => selected.has(id));
  const isDashed = lines.every(({ style }) => style === "dashed");
  const change = (part: Partial<CanvasEdge>) =>
    onChange({
      ...canvas,
      edges: canvas.edges.map((edge) =>
        selected.has(edge.id) ? { ...edge, ...part } : edge,
      ),
    });
  const arrows = ways.map(({ name, ...ends }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(
        ({ fromEnd, toEnd }) =>
          fromEnd === ends.fromEnd && toEnd === ends.toEnd,
      )}
      onAction={() => change(ends)}
    />
  ));
  return (
    <>
      {arrows}
      <MenuLine />
      <MenuItem
        name="Dashed"
        isCurrent={isDashed}
        onAction={() => change({ style: isDashed ? "solid" : "dashed" })}
      />
    </>
  );
}
