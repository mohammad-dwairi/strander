import { useMemo } from "react";
import {
  drawSequence,
  HALF_BAR,
  LOOP,
  type SequenceDrawing,
  TAB,
} from "./drawSequence";
import styles from "./Sequence.module.css";
import { DiagramError } from "./source";
import { LINE, widthOf } from "./textSize";

/** Lines of text of which the first stands at `y`. */
function Lines({
  lines,
  x,
  y,
  anchor = "middle",
}: {
  readonly lines: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly anchor?: "start" | "middle";
}) {
  return (
    <text textAnchor={anchor}>
      {lines.map((line, index) => (
        <tspan key={index} x={x} y={y + index * LINE}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function Head({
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

function Message({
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
        <Lines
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
      <Lines
        lines={lines}
        x={(from + to) / 2}
        y={y - 7 - (lines.length - 1) * LINE}
      />
    </>
  );
}

function Drawing({ drawing }: { readonly drawing: SequenceDrawing }) {
  const { width, height, head } = drawing;
  return (
    <svg
      role="img"
      aria-label={`Sequence of ${drawing.participants.map(({ lines }) => lines.join(" ")).join(", ")}`}
      className={styles.sequence}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {drawing.frames.map(({ kind, text, parts, ...box }, index) => {
        const tab = widthOf(kind) + 20;
        return (
          <g key={index}>
            <rect className={styles.frame} rx="6" {...box} />
            <path
              className={styles.tab}
              d={`M${box.x},${box.y + 6} a6,6 0 0 1 6,-6 H${box.x + tab} v${TAB - 7} l-7,7 H${box.x} Z`}
            />
            <Lines lines={[kind]} x={box.x + 8} y={box.y + 15} anchor="start" />
            {text && (
              <Lines
                lines={[`[${text}]`]}
                x={box.x + tab + 10}
                y={box.y + 15}
                anchor="start"
              />
            )}
            {parts.map((part, index) => (
              <g key={index}>
                <path
                  className={styles.part}
                  d={`M${box.x},${part.y} h${box.width}`}
                />
                {part.text && (
                  <Lines
                    lines={[`[${part.text}]`]}
                    x={box.x + 10}
                    y={part.y + 17}
                    anchor="start"
                  />
                )}
              </g>
            ))}
          </g>
        );
      })}
      {drawing.participants.map(
        ({ x, width, height: own, lines, isActor }, index) => (
          <g key={index}>
            <path className={styles.life} d={`M${x},${head} V${height}`} />
            {isActor ? (
              <path
                className={styles.actor}
                transform={`translate(0 ${head - own})`}
                d={`M${x - 6},8 a6,6 0 1 1 12,0 a6,6 0 1 1 -12,0 M${x},14 V29 M${x - 11},19 H${x + 11} M${x - 9},42 L${x},29 L${x + 9},42`}
              />
            ) : (
              <rect
                className={styles.box}
                x={x - width / 2}
                y={head - own}
                width={width}
                height={own}
                rx="6"
              />
            )}
            <g className={styles.name}>
              <Lines
                lines={lines}
                x={x}
                y={
                  head -
                  own / 2 +
                  4.5 -
                  ((lines.length - 1) * LINE) / 2 +
                  (isActor ? 22 : 0)
                }
              />
            </g>
          </g>
        ),
      )}
      {drawing.active.map(({ x, from, to }, index) => (
        <rect
          key={index}
          className={styles.bar}
          x={x - HALF_BAR}
          y={from}
          width={2 * HALF_BAR}
          height={to - from}
          rx="2"
        />
      ))}
      {drawing.messages.map((message, index) => (
        <Message key={index} {...message} />
      ))}
      {drawing.notes.map(({ lines, ...box }, index) => (
        <g key={index} className={styles.note}>
          <rect rx="4" {...box} />
          <Lines lines={lines} x={box.x + box.width / 2} y={box.y + 7 + 13.5} />
        </g>
      ))}
    </svg>
  );
}

/** A sequence diagram that is written as Mermaid. One that cannot be read is shown as it was written, with the reason. */
export function Sequence({ text }: { readonly text: string }) {
  const drawing = useMemo(() => {
    try {
      return drawSequence(text);
    } catch (error) {
      if (error instanceof DiagramError) return error.message;
      throw error;
    }
  }, [text]);
  if (typeof drawing !== "string") return <Drawing drawing={drawing} />;
  return (
    <>
      <pre>
        <code>{text}</code>
      </pre>
      <p className={styles.reason}>{drawing}</p>
    </>
  );
}
