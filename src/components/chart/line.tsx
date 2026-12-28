import { Fragment } from "react";
import styles from "./chart.module.css";
import { Legend } from "./legend";
import { type ChartData, shown, ticksFor } from "./read-chart";
import { withUnit } from "./with-unit";

/** The most names below a line, so that none is written over another. */
const MOST_NAMES = 6;

export function Line({ names, series }: ChartData) {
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
