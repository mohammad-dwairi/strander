import type { FC } from 'react'

import { count } from '@records/words'
import styles from './marks.module.css'

interface PointsProps {
  readonly points: number
}

export const Points: FC<PointsProps> = ({ points }) => (
  <span role="img" aria-label={count(points, 'point')} className={styles.points}>
    {points}
  </span>
)
