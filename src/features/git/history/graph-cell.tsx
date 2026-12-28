import { type GraphLine, type GraphRow, MOST_LANES } from "./graph";
import styles from "./history-panel.module.css";

const HEIGHT = 24;

const MIDDLE = HEIGHT / 2;

/** From one lane to the next. */
const LANE = 12;

const xOf = (lane: number) => LANE * lane + LANE / 2;

function wayOf({ from, to }: GraphLine, lane: number) {
  const [start, end] = [xOf(from ?? lane), xOf(to ?? lane)];
  const [top, bottom] = [
    from === undefined ? MIDDLE : 0,
    to === undefined ? MIDDLE : HEIGHT,
  ];
  if (start === end) return `M${start} ${top}V${bottom}`;
  const half = (top + bottom) / 2;
  return `M${start} ${top}C${start} ${half} ${end} ${half} ${end} ${bottom}`;
}

/** The part of the graph that is in the row of a commit. The names in the row say the same in words. */
export function GraphCell({
  row: { lane, colour, lines, width },
}: {
  readonly row: GraphRow;
}) {
  return (
    <svg
      aria-hidden
      width={LANE * width}
      height={HEIGHT}
      className={styles.graph}
    >
      {lines.map((line) => (
        <path
          key={`${line.from} ${line.to}`}
          d={wayOf(line, lane)}
          data-line={line.colour}
        />
      ))}
      {lane < MOST_LANES && (
        <circle cx={xOf(lane)} cy={MIDDLE} r={3.5} data-line={colour} />
      )}
    </svg>
  );
}
