import type { FC } from 'react'

import { Icon } from '../icon'
import styles from './check.module.css'

interface BoxProps {
  readonly isIndeterminate?: boolean
}

export const Box: FC<BoxProps> = ({ isIndeterminate }) => (
  <span className={styles.box}>
    <Icon name={isIndeterminate ? 'minus' : 'check'} />
  </span>
)
