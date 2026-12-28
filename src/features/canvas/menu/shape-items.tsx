import { Icon, MenuItem, Submenu } from "../../../components/controls";
import type { Shape } from "../../../ipc/types/shape";
import {
  flowShapes,
  grown,
  hasRows,
  isBare,
  table,
  umlShapes,
} from "../../../records/canvas";
import { ShapeIcon } from "../card";
import type { BoardActions } from "./board-actions";

/** The shapes that can be put on the board, as items of a menu. */
export const shapeItems = (onShape: (shape: Shape) => void) => {
  const items = (shapes: typeof flowShapes) =>
    shapes.map(({ id, name }) => (
      <MenuItem
        key={id}
        icon={<ShapeIcon shape={id} />}
        name={name}
        onAction={() => onShape(id)}
      />
    ));
  return (
    <>
      <Submenu icon={<Icon name="shape" />} name="Flowchart">
        {items(flowShapes)}
      </Submenu>
      <Submenu icon={<Icon name="uml" />} name="UML">
        {items(umlShapes)}
      </Submenu>
      <MenuItem
        icon={<Icon name="table" />}
        name={table.name}
        onAction={() => onShape(table.id)}
      />
    </>
  );
};

/** What the selected shapes can be, when none of them has rows or is without words. */
export function kindItems({ canvas, selected, onChange }: BoardActions) {
  const nodes = canvas.nodes.filter(({ id }) => selected.has(id));
  const shapes = nodes.map((node) =>
    node.type === "shape" && !hasRows(node.shape) && !isBare(node.shape)
      ? node.shape
      : undefined,
  );
  if (shapes.length === 0 || shapes.includes(undefined)) return undefined;
  const kinds = [...flowShapes, ...umlShapes].filter(
    ({ id }) => !hasRows(id) && !isBare(id),
  );
  return kinds.map(({ id, name }) => (
    <MenuItem
      key={id}
      icon={<ShapeIcon shape={id} />}
      name={name}
      isCurrent={shapes.every((shape) => shape === id)}
      onAction={() =>
        onChange({
          ...canvas,
          nodes: canvas.nodes.map((node) =>
            node.type === "shape" && selected.has(node.id)
              ? grown({ ...node, shape: id })
              : node,
          ),
        })
      }
    />
  ));
}
