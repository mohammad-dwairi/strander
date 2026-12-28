import type { ShapeNode } from "../../../ipc/types/shape-node";
import {
  fitted,
  hasRows,
  isBare,
  MOST_ROW,
  MOST_ROWS,
  outlineOf,
} from "../../../records/canvas";
import styles from "./shape.module.css";
import { Words } from "./words";

/** The parts of a shape that a person writes. The rows are typed as the lines of one text. */
export type ShapePart = "name" | "stereotype" | "fields" | "methods";

/** A shape with one of its parts written anew. */
export function written<Node extends ShapeNode>(
  node: Node,
  part: ShapePart,
  text: string,
): Node {
  if (part === "name" || part === "stereotype")
    return { ...node, [part]: text };
  const rows = text
    .split("\n")
    .slice(0, MOST_ROWS)
    .map((row) => row.slice(0, MOST_ROW));
  return { ...node, [part]: text ? rows : [] };
}

export interface ShapeContentProps {
  readonly node: ShapeNode;
  /** Whether its words are drawn. */
  readonly isDrawn: boolean;
  readonly editing?: {
    readonly onText: (text: string, part?: ShapePart) => void;
    readonly most: number;
  };
}

/** A shape in its one look, with what is written on it. */
export function ShapeContent({ node, isDrawn, editing }: ShapeContentProps) {
  const { shape, width } = node;
  // While a class or a table is written, it has its empty parts too.
  const height =
    editing && hasRows(shape)
      ? Math.max(
          node.height,
          fitted({
            ...node,
            stereotype: shape === "class" ? "kind" : "",
            fields: node.fields.length > 0 ? node.fields : [""],
            methods:
              shape === "class" && node.methods.length === 0
                ? [""]
                : node.methods,
          }).height,
        )
      : node.height;
  const { body, marks } = outlineOf(shape, width, height);
  return (
    <>
      <svg
        aria-hidden
        data-shape={shape}
        className={styles.outline}
        width={width}
        height={height}
      >
        <path className={styles.body} d={body} />
        {marks && <path className={styles.marks} d={marks} />}
      </svg>
      {isDrawn && !isBare(shape) && (
        <div
          data-shape={shape}
          data-rows={hasRows(shape) || undefined}
          className={styles.words}
        >
          <Words node={node} editing={editing} />
        </div>
      )}
    </>
  );
}
