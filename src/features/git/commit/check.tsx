import type { FC } from 'react'
import { Checkbox } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from '../git.module.css'

interface CheckProps {
  readonly label: string
  readonly isSelected: boolean
  readonly isIndeterminate?: boolean
  readonly onChange: (isSelected: boolean) => void
}

export const Check: FC<CheckProps> = ({ label, ...props }) => (
  <Checkbox {...props} aria-label={label} className={styles.check}>
    <Icon name={props.isIndeterminate ? 'minus' : 'check'} />
  </Checkbox>
)
