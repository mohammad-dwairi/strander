import type { FC, ReactNode } from 'react'

import { Icon } from '@components/controls'
import styles from '../live.module.css'
import { Box } from './box'

interface NothingProps {
  readonly words: string
  readonly children: ReactNode
}

/** A link that leads to nothing, with the words that it was written with. */
export const Nothing: FC<NothingProps> = ({ words, children }) => (
  <Box label={words}>
    {(options) => (
      <div className={styles.head}>
        <span className={styles.gone}>
          <Icon name="link-off" />
        </span>
        <span className={styles.lost}>{words}</span>
        <span className={styles.fact}>{children}</span>
        {options}
      </div>
    )}
  </Box>
)
