import { WritingField } from "../../../components/controls";
import {
  hasRows,
  MOST_NAME,
  MOST_ROW,
  MOST_ROWS,
  shapeName,
} from "../../../records/canvas";
import type { ShapeContentProps, ShapePart } from "./shape-content";
import styles from "./shape.module.css";

export function Words({
  node,
  editing,
}: Pick<ShapeContentProps, "node" | "editing">) {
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
