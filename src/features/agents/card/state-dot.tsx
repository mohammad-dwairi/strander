import type { FC } from 'react'

import styles from './agents.module.css'

interface StateDotProps {
  readonly state: string
}

export const StateDot: FC<StateDotProps> = ({ state }) => <span aria-hidden data-state={state} className={styles.dot} />
