import type { FC } from 'react'
import { Radio } from 'react-aria-components'

import styles from '../github.module.css'

interface ChoiceProps {
  readonly value: string
  readonly name: string
  readonly about: string
}

export const Choice: FC<ChoiceProps> = ({ value, name, about }) => (
  <Radio value={value} className={styles.verdict}>
    <span className={styles.dot} />
    <span className={styles.name}>{name}</span>
    <span className={styles.small}>{about}</span>
  </Radio>
)
