import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './marks.module.css'

export const TrackerIcon: FC = () => (
  <span className={styles.tracker}>
    <Icon name="tracker" />
  </span>
)
