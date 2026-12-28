import { Fragment } from "react";
import styles from "./Chart.module.css";
import {
  type ChartData,
  type ChartKind,
  type Series,
  shown,
  ticksFor,
} from "./readChart";

const withUnit = (value: number, unit: string) =>
  unit ? `${shown(value)} ${unit}` : shown(value);

/** Says which color is what, once there is more than one. */
function Legend({ series }: { readonly series: readonly Series[] }) {
  if (series.length < 2) return null;
  return (
    <div className={styles.legend}>
      {series.map(({ name }, place) => (
        <span key={place}>
          <i data-series={place} />
          {name}
        </span>
      ))}
    </div>
  );
}

function Bars({ names, series }: ChartData) {
  const most = Math.max(
    ...series.flatMap(({ values }) => values.map((v) => v ?? 0)),
  );
  return (
    <>
      <Legend series={series} />
      <div className={styles.bars}>
        {names.map((name, row) => (
          <Fragment key={row}>
            <span>{name}</span>
            <div>
              {series.map(({ name, unit, values }, place) => {
                const value = values[row];
                return (
                  <div key={place} className={styles.bar}>
                    {series.length > 1 && (
                      <span className={styles.unseen}>{name}: </span>
                    )}
                    <i
                      data-series={place}
                      style={{ "--share": (value ?? 0) / most } as object}
                    />
                    {value === undefined ? "–" : withUnit(value, unit)}
                  </div>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </>
  );
}

/** The most names below a line, so that none is written over another. */
const MOST_NAMES = 6;

function Line({ names, series }: ChartData) {
  const ticks = ticksFor(
    series.flatMap(({ values }) => values.filter((v) => v !== undefined)),
  );
  const [low, high] = [ticks[0], ticks.at(-1)!];
  const last = names.length - 1;
  const across = (place: number) => (100 * place) / last;
  const up = (value: number) => (100 * (value - low)) / (high - low);
  const every = Math.ceil(names.length / MOST_NAMES);
  const says = series
    .map(({ name, unit, values }) => {
      const known = values.filter((value) => value !== undefined);
      if (known.length === 0) return `${name}: nothing`;
      return `${name}: from ${withUnit(known[0], unit)} to ${withUnit(known.at(-1)!, unit)}`;
    })
    .join(". ");
  return (
    <>
      <Legend series={series} />
      <div role="img" aria-label={says} className={styles.line}>
        <div className={styles.scale}>
          {ticks.map((tick) => (
            <span key={tick} style={{ bottom: `${up(tick)}%` }}>
              {shown(tick)}
            </span>
          ))}
          {/* As wide as the widest of them. */}
          <b>
            {ticks.map(shown).reduce((a, b) => (b.length > a.length ? b : a))}
          </b>
        </div>
        <div className={styles.plot}>
          {ticks.map((tick) => (
            <i key={tick} data-tick={tick} style={{ bottom: `${up(tick)}%` }} />
          ))}
          {/* The words stand beside it, so it can be drawn in any shape. */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {series.map(({ values }, place) => (
              <path
                key={place}
                data-series={place}
                vectorEffect="non-scaling-stroke"
                d={values
                  .map((value, at) =>
                    value === undefined
                      ? ""
                      : `${at === 0 || values[at - 1] === undefined ? "M" : "L"}${across(at)} ${100 - up(value)}`,
                  )
                  .join("")}
              />
            ))}
          </svg>
          {series.map(({ values }, place) => {
            const at = values.findLastIndex((value) => value !== undefined);
            if (at < 0) return null;
            const spot = {
              left: `${across(at)}%`,
              bottom: `${up(values[at]!)}%`,
            };
            return (
              <Fragment key={place}>
                <i data-series={place} className={styles.dot} style={spot} />
                <span className={styles.end} style={spot}>
                  {shown(values[at]!)}
                </span>
              </Fragment>
            );
          })}
          {names.map((name, at) => (
            <div
              key={at}
              className={styles.moment}
              data-late={at > last / 2 || undefined}
              style={{ left: `${across(at)}%`, width: `${100 / last}%` }}
            >
              <div className={styles.tip}>
                <b>{name}</b>
                {series.map(({ name, unit, values }, place) => (
                  <span key={place}>
                    <i data-series={place} />
                    {name}
                    <b>
                      {values[at] === undefined
                        ? "–"
                        : withUnit(values[at], unit)}
                    </b>
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div className={styles.names}>
            {names.map(
              (name, at) =>
                // Counted from the end, which is what a reader asks for.
                (last - at) % every === 0 && (
                  <span key={at} style={{ left: `${across(at)}%` }}>
                    {name}
                  </span>
                ),
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Numbers({ names, series, written }: ChartData) {
  const [now, before] = series;
  return (
    <div className={styles.numbers}>
      {names.map((name, row) => {
        const [is, was] = [now.values[row]!, before?.values[row]];
        const most = Math.max(Math.abs(is), Math.abs(was ?? 0)) || 1;
        return (
          <div key={row}>
            <div>{name}</div>
            <div className={styles.number}>{written[row][0]}</div>
            {was !== undefined && (
              <>
                <div aria-hidden className={styles.pair}>
                  {[is, was].map((value, place) => (
                    <i
                      key={place}
                      style={{ width: `${(100 * Math.abs(value)) / most}%` }}
                    />
                  ))}
                </div>
                <div className={styles.before}>
                  {written[row][1]} {before.name.toLowerCase()}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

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
      data-chart={kind}
      data-words={inWords(data)}
      className={styles.chart}
    >
      <Kind {...data} />
    </figure>
  );
}
