import { Bars } from "./bars";
import styles from "./chart.module.css";
import { Line } from "./line";
import { Numbers } from "./numbers";
import type { ChartData, ChartKind } from "./read-chart";

const kinds = { bars: Bars, line: Line, numbers: Numbers };

/** The numbers in words, a line for each name, for a copy that has no drawing. */
const inWords = ({ names, series, written }: ChartData) =>
  names
    .map((name, row) => {
      const says = series.map(
        ({ name, unit }, at) =>
          `${name} ${written[row][at] || "–"}${unit && ` ${unit}`}`,
      );
      return `${name}: ${says.join(", ")}`;
    })
    .join("\n");

export interface ChartProps {
  readonly kind: ChartKind;
  readonly data: ChartData;
}

/** A table as a chart. Every size follows the letters around it, and it is as wide as its place. */
export function Chart({ kind, data }: ChartProps) {
  const Kind = kinds[kind];
  return (
    <figure
      data-look={kind}
      data-words={inWords(data)}
      className={styles.chart}
    >
      <Kind {...data} />
    </figure>
  );
}
