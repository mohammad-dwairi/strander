import type { FC } from 'react'

import styles from './marks.module.css'

interface PointsProps {
  readonly points: number
}

export const Points: FC<PointsProps> = ({ points }) => (
  <span role="img" aria-label={`${points} ${points === 1 ? 'point' : 'points'}`} className={styles.points}>
    {points}
  </span>
)
