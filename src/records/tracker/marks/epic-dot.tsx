import type { FC } from 'react'

import styles from './marks.module.css'

interface EpicDotProps {
  readonly colour?: string | null
}

/** The square in the colour of an epic. */
export const EpicDot: FC<EpicDotProps> = ({ colour }) => (
  <span aria-hidden data-colour={colour ?? undefined} className={styles.dot} />
)
