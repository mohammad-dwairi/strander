import type { FC } from 'react'
import { Radio, type RadioProps } from 'react-aria-components'

import styles from '../tracker-dialogs.module.css'

export const KindCard: FC<
  Pick<RadioProps, 'value'> & {
    readonly name: string
    readonly about: string
  }
> = ({ name, about, ...props }) => (
  <Radio {...props} className={styles.kind}>
    <span className={styles.kindName}>{name}</span>
    <span>{about}</span>
  </Radio>
)
