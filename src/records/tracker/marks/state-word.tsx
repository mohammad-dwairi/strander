import type { FC } from 'react'

import type { ColumnMeaning } from '@ipc/types/column-meaning'
import styles from './marks.module.css'

interface StateWordProps {
  readonly name: string
  readonly meaning: ColumnMeaning
}

/** The name of a column, in the colour of what it means. */
export const StateWord: FC<StateWordProps> = ({ name, meaning }) => (
  <span data-meaning={meaning} className={styles.state}>
    {name}
  </span>
)
