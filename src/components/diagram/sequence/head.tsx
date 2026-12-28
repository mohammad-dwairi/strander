import type { SequenceDrawing } from "../../diagram-text";
import styles from "./sequence.module.css";

export function Head({
  look,
  x,
  y,
  way,
}: {
  readonly look: SequenceDrawing["messages"][number]["head"];
  readonly x: number;
  readonly y: number;
  /** 1 for one that points to the right, and -1 to the left. */
  readonly way: 1 | -1;
}) {
  const back = x - 9 * way;
  switch (look) {
    case "none":
      return null;
    case "arrow":
      return (
        <path
          className={styles.head}
          d={`M${x},${y} L${back},${y - 4.5} L${back},${y + 4.5} Z`}
        />
      );
    case "open":
      return (
        <path
          className={styles.line}
          d={`M${back},${y - 5.5} L${x},${y} L${back},${y + 5.5}`}
        />
      );
    case "cross":
      return (
        <path
          className={styles.line}
          d={`M${back - 4 * way},${y - 5} L${x - 3 * way},${y + 5} M${back - 4 * way},${y + 5} L${x - 3 * way},${y - 5}`}
        />
      );
  }
}
