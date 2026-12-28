import { type FC, Fragment } from 'react'

import styles from './chart.module.css'
import { Legend } from './legend'
import type { ChartData } from './read-chart'
import { withUnit } from './with-unit'

export const Bars: FC<ChartData> = ({ names, series }) => {
  const most = Math.max(...series.flatMap(({ values }) => values.map((v) => v ?? 0)))
  return (
    <>
      <Legend series={series} />
      <div className={styles.bars}>
        {names.map((name, row) => (
          <Fragment key={row}>
            <span>{name}</span>
            <div>
              {series.map(({ name, unit, values }, place) => {
                const value = values[row]
                return (
                  <div key={place} className={styles.bar}>
                    {series.length > 1 && <span className={styles.unseen}>{name}: </span>}
                    <i data-series={place} style={{ '--share': (value ?? 0) / most } as object} />
                    {value === undefined ? '–' : withUnit(value, unit)}
                  </div>
                )
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </>
  )
}
