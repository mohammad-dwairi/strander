import type { Point } from "../../../records/canvas";
import styles from "./graph-picture.module.css";
import { boxOfWords } from "./lines";

/** What keeps a line from going through its words. */
export function LabelGround({
  lines,
  ...at
}: Point & { readonly lines: readonly string[] }) {
  const { x, y, width, height } = boxOfWords(lines, at, "middle");
  return (
    <rect
      className={styles.ground}
      rx="4"
      x={x - 6}
      y={y - 1}
      width={width + 12}
      height={height + 2}
    />
  );
}
