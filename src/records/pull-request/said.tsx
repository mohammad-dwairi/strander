import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './said.module.css'
import type { Said } from './words'

interface SaidOfProps {
  readonly said: Said
}

/** One thing about a pull request, with its sign and its colour. */
export const SaidOf: FC<SaidOfProps> = ({ said: { tone, icon, words } }) => (
  <span data-said className={styles.said} data-tone={tone}>
    {icon && <Icon name={icon} />}
    {words}
  </span>
)

/** The same where there is room for its sign alone. */
export const SignOf: FC<SaidOfProps> = ({ said: { tone, icon, words } }) => (
  <span role="img" aria-label={words} className={styles.said} data-tone={tone}>
    {icon && <Icon name={icon} />}
  </span>
)
