import type { FC } from 'react'
import { Checkbox } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './ticket-body.module.css'

interface CheckProps {
  readonly label: string
  readonly isSelected: boolean
  readonly onChange: (isSelected: boolean) => void
}

export const Check: FC<CheckProps> = ({ label, ...props }) => (
  <Checkbox {...props} aria-label={label} className={styles.check}>
    <span className={styles.box}>
      <Icon name="check" />
    </span>
  </Checkbox>
)
