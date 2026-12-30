import type { CSSProperties, FC } from 'react'

import styles from './nothing.module.css'

export interface OutlineBarProps {
  /** Such as "60%". */
  readonly width: string
  /** In pixels: 6 for a line of text, and more for a name, a card or a mark. */
  readonly height?: number
}

/** One gray bar of an outline, which stands for a line of text or a card that will be there. */
export const OutlineBar: FC<OutlineBarProps> = ({ width, height = 6 }) => (
  <span className={styles.bar} style={{ '--bar-width': width, '--bar-height': `${height}px` } as CSSProperties} />
)
