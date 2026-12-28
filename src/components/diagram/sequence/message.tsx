import { HALF_BAR, LINE, LOOP, type SequenceDrawing } from "../../diagram-text";
import { Words } from "../picture";
import { Head } from "./head";
import styles from "./sequence.module.css";

export function Message({
  from,
  to,
  y,
  isLoop,
  lines,
  isDashed,
  head,
  isTwoWay,
}: SequenceDrawing["messages"][number]) {
  const dash = isDashed ? "5 4" : undefined;
  if (isLoop) {
    const start = from + HALF_BAR;
    const { x: out, y: down } = LOOP;
    return (
      <>
        <path
          className={styles.line}
          strokeDasharray={dash}
          d={`M${start},${y} H${start + out - 8} Q${start + out},${y} ${start + out},${y + 8} V${y + down - 8} Q${start + out},${y + down} ${start + out - 8},${y + down} H${start + 6}`}
        />
        <Head look={head} x={start} y={y + down} way={-1} />
        <Words
          lines={lines}
          x={start + 4}
          y={y - 7 - (lines.length - 1) * LINE}
          anchor="start"
        />
      </>
    );
  }
  const way = to > from ? 1 : -1;
  const start = from + (HALF_BAR + 1) * way;
  const end = to - (HALF_BAR + 1) * way;
  const has = (isEnd: boolean) => (head === "arrow" && isEnd ? 6 * way : 0);
  return (
    <>
      <path
        className={styles.line}
        strokeDasharray={dash}
        d={`M${start + has(isTwoWay)},${y} H${end - has(true)}`}
      />
      <Head look={head} x={end} y={y} way={way} />
      {isTwoWay && (
        <Head look={head} x={start} y={y} way={way === 1 ? -1 : 1} />
      )}
      <Words
        lines={lines}
        x={(from + to) / 2}
        y={y - 7 - (lines.length - 1) * LINE}
      />
    </>
  );
}
