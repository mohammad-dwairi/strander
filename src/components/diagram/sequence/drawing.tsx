import {
  HALF_BAR,
  LINE,
  type SequenceDrawing,
  TAB,
  widthOf,
} from "../../diagram-text";
import { Picture, Words } from "../picture";
import { Message } from "./message";
import styles from "./sequence.module.css";

export function Drawing({ drawing }: { readonly drawing: SequenceDrawing }) {
  const { width, height, head } = drawing;
  return (
    <Picture
      label={`Sequence of ${drawing.participants.map(({ lines }) => lines.join(" ")).join(", ")}`}
      box={{ width, height }}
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
            <Words lines={[kind]} x={box.x + 8} y={box.y + 15} anchor="start" />
            {text && (
              <Words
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
                  <Words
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
              <Words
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
          <Words lines={lines} x={box.x + box.width / 2} y={box.y + 7 + 13.5} />
        </g>
      ))}
    </Picture>
  );
}
