import type { FC, ReactNode } from 'react'
import { Radio, type RadioProps } from 'react-aria-components'

import styles from '../tracker-dialogs.module.css'

export const KindCard: FC<
  Pick<RadioProps, 'value'> & {
    readonly name: string
    readonly about: string
    readonly children: ReactNode
  }
> = ({ name, about, children, ...props }) => (
  <Radio {...props} className={styles.kind}>
    {children}
    <span className={styles.kindName}>{name}</span>
    <span>{about}</span>
  </Radio>
)
