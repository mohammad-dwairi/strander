import type { FC } from 'react'

import styles from '../title-bar.module.css'

interface SwatchProps {
  readonly codeTheme: string
}

/** The ground of a theme for code, with four of its colours. */
export const Swatch: FC<SwatchProps> = ({ codeTheme }) => (
  <span aria-hidden data-code={codeTheme} className={styles.swatch}>
    <i />
    <i />
    <i />
    <i />
  </span>
)
