import { WritingField } from "../../components/WritingField";
import type { Shape } from "../../ipc/types/Shape";
import type { ShapeNode } from "../../ipc/types/ShapeNode";
import {
  fitted,
  hasRows,
  isBare,
  MOST_NAME,
  MOST_ROW,
  MOST_ROWS,
  outlineOf,
  shapeName,
} from "./shapes";
import styles from "./Shape.module.css";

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

/** A small drawing of a shape, for a menu that names it too. */
export function ShapeIcon({ shape }: { readonly shape: Shape }) {
  const isRound = shape === "start" || shape === "end" || shape === "circle";
  const width = isRound ? 11 : 14;
  const height = isRound ? 11 : shape === "fork" ? 3 : 10;
  const { body, marks } = outlineOf(shape, width, height);
  const box =
    "M2 0h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z";
  const path =
    shape === "actor"
      ? "M5 3a2 2 0 1 1 4 0a2 2 0 1 1-4 0M7 5v4M3.5 6.5h7M4 12l3-3 3 3"
      : hasRows(shape)
        ? `${box}M0 3.5h14`
        : shape === "component"
          ? `${box}M8.5 2.5h3v3h-3z`
          : shape === "database"
            ? "M1 2.5c0-3 12-3 12 0v6c0 3-12 3-12 0zM1 2.5c0 3 12 3 12 0"
            : shape === "process"
              ? box
              : shape === "note"
                ? "M1 0h8l4 4v6h-12zM9 0v4h4"
                : body + (marks ?? "");
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox={`${(width - 16) / 2} ${((shape === "actor" ? 12 : height) - 16) / 2} 16 16`}
      className={styles.icon}
      data-full={shape === "start" || shape === "fork" || undefined}
    >
      <path d={path} />
    </svg>
  );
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

function Words({ node, editing }: Pick<ShapeContentProps, "node" | "editing">) {
  const { shape, name, stereotype, fields, methods } = node;
  const field = (part: ShapePart, label: string, placeholder: string) => {
    if (!editing) return null;
    const isLine = part === "stereotype" || (part === "name" && hasRows(shape));
    const value =
      part === "fields" || part === "methods"
        ? node[part].join("\n")
        : node[part];
    const most =
      part === "name"
        ? MOST_NAME
        : part === "stereotype"
          ? 80
          : MOST_ROW * MOST_ROWS;
    return (
      <WritingField
        label={label}
        isLine={isLine}
        value={value}
        onChange={(text) => editing.onText(text, part)}
        maxLength={Math.min(most, editing.most)}
        placeholder={placeholder}
        autoFocus={part === "name"}
      />
    );
  };
  if (!hasRows(shape))
    return (
      <div className={styles.name}>
        {field("name", "Name of the shape", shapeName(shape)) ?? name}
      </div>
    );
  const rows = (part: "fields" | "methods", label: string, hint: string) =>
    (editing || node[part].length > 0) && (
      <div className={styles.rows}>
        {field(part, label, hint) ??
          node[part].map((row, at) => (
            <div key={at} className={styles.row}>
              {row}
            </div>
          ))}
      </div>
    );
  return (
    <>
      <div className={styles.head}>
        {(editing || stereotype) && shape === "class" && (
          <div className={styles.stereotype}>
            {field("stereotype", "Kind of class", "Kind") ?? `«${stereotype}»`}
          </div>
        )}
        <div className={styles.title}>
          {field("name", "Name of the shape", shapeName(shape)) ?? name}
        </div>
      </div>
      {shape === "entity" ? (
        rows("fields", "Columns", "Columns")
      ) : (
        <>
          {rows("fields", "Attributes", "Attributes")}
          {(editing || fields.length + methods.length > 0) &&
            rows("methods", "Operations", "Operations")}
        </>
      )}
    </>
  );
}
