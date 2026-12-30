import type { FC } from 'react'

import logo from './logo.svg'
import styles from './opening.module.css'

export interface LogoProps {
  readonly size: number
  /** Whether it waits a moment, so that nobody sees it flash when what it stands for is there at once. */
  readonly isLate?: boolean
}

export const Logo: FC<LogoProps> = ({ size, isLate }) => (
  <img alt="" src={logo} width={size} height={size} draggable={false} data-late={isLate} className={styles.logo} />
)
