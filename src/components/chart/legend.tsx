import type { FC } from 'react'

import styles from './chart.module.css'
import type { Series } from './read-chart'

interface LegendProps {
  readonly series: readonly Series[]
}

/** Says which color is what, once there is more than one. */
export const Legend: FC<LegendProps> = ({ series }) => {
  if (series.length < 2) {
    return null
  }
  return (
    <div className={styles.legend}>
      {series.map(({ name }, place) => (
        <span key={place}>
          <i data-series={place} />
          {name}
        </span>
      ))}
    </div>
  )
}
