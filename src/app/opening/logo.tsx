import type { FC } from 'react'

import logo from './logo.svg'
import styles from './opening.module.css'

export interface LogoProps {
  readonly size: number
}

export const Logo: FC<LogoProps> = ({ size }) => (
  <img alt="" src={logo} width={size} height={size} draggable={false} className={styles.logo} />
)
