import type { FC } from 'react'

import styles from './marks.module.css'
import { StateMark, type StateMarkProps } from './state-mark'

interface StateWordProps extends StateMarkProps {
  readonly name: string
  /** Whether its sign stands before it. */
  readonly hasMark?: boolean
}

/** The name of a column, in the colour of what it means. */
export const StateWord: FC<StateWordProps> = ({ name, meaning, isFurther, hasMark }) => (
  <span data-meaning={meaning} className={styles.state}>
    {hasMark && <StateMark meaning={meaning} isFurther={isFurther} />}
    <span className={styles.stateName}>{name}</span>
  </span>
)
