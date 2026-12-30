import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './said.module.css'
import type { SaidOfProps } from './said-of'

/** One thing about a pull request where there is room for its sign alone. */
export const SignOf: FC<SaidOfProps> = ({ said: { tone, icon, words } }) => (
  <span role="img" aria-label={words} className={styles.said} data-tone={tone}>
    {icon && <Icon name={icon} />}
  </span>
)
