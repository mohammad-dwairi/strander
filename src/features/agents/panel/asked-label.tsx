import type { FC } from 'react'

import styles from './panel.module.css'

interface AskedLabelProps {
  readonly app: string
  readonly onPress: () => void
}

/** Says beside the icon who has just asked something. The number at the icon stays for longer. */
export const AskedLabel: FC<AskedLabelProps> = ({ app, onPress }) => (
  <span role="status" className={styles.asked}>
    <button type="button" className={styles.label} onClick={onPress}>
      <span className={styles.name}>{app}</span> asks you something
    </button>
  </span>
)
