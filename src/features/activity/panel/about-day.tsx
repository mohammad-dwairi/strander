import type { FC } from 'react'

import styles from './activity-panel.module.css'

/** As many as the core lists. */
const MOST = 100

interface AboutDayProps {
  readonly listed: number
}

/** Why the list of a day can be shorter than what the tile of it counts. */
export const AboutDay: FC<AboutDayProps> = ({ listed }) => (
  <p className={styles.nothing}>
    {listed >= MOST && `These are the last ${MOST}. `}
    Small steps of yours, such as moving or deleting something, are counted but not listed.
  </p>
)
