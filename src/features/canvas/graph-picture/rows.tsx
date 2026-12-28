import { Words } from "../../../components/diagram";
import { LINE } from "../../../components/diagram-text";
import type { ShapeNode } from "../../../ipc/types/shape-node";
import styles from "./graph-picture.module.css";
import { BASE, cut } from "./words-of-shape";

/** The name of a class or a table with its rows below it, each part under a line. */
export function Rows({ node }: { readonly node: ShapeNode }) {
  const { shape, name, stereotype, fields, methods, width } = node;
  const room = width - 28;
  const head = (stereotype ? 2 : 1) * LINE + 16;
  // A class with operations alone has the empty place of its attributes no more than on a canvas.
  const parts = [fields, ...(shape === "class" ? [methods] : [])].filter(
    (rows) => rows.length > 0,
  );
  const tops = parts.map((_, index) =>
    parts
      .slice(0, index)
      .reduce((top, rows) => top + rows.length * LINE + 15, head),
  );
  return (
    <>
      <path
        className={styles.title}
        d={`M0,${head}V6a6,6 0 0 1 6,-6H${width - 6}a6,6 0 0 1 6,6V${head}Z`}
      />
      {stereotype && (
        <Words
          lines={[cut(`«${stereotype}»`, room)]}
          x={width / 2}
          y={8 + BASE}
        />
      )}
      <g className={styles.name}>
        <Words
          lines={[cut(name, room)]}
          x={width / 2}
          y={8 + (stereotype ? LINE : 0) + BASE}
        />
      </g>
      {parts.map((rows, index) => (
        <g key={index}>
          <path className={styles.rule} d={`M0,${tops[index]}H${width}`} />
          <Words
            lines={rows.map((row) => cut(row, room))}
            x={14}
            y={tops[index] + 8 + BASE}
            anchor="start"
          />
        </g>
      ))}
    </>
  );
}
