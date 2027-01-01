import type { FC, ReactNode } from 'react'
import { Checkbox } from 'react-aria-components'

import { Box } from './box'
import styles from './check.module.css'

interface CheckRowProps {
  /** What the whole row says to assistive technology, where the words in it do not say it alone. */
  readonly label?: string
  readonly isSelected: boolean
  readonly isIndeterminate?: boolean
  readonly isDisabled?: boolean
  readonly onChange: (isSelected: boolean) => void
  readonly children: ReactNode
}

/** A row of a list with a box to tick at its end. A press anywhere on it ticks the box. */
export const CheckRow: FC<CheckRowProps> = ({ label, children, ...props }) => (
  <Checkbox {...props} aria-label={label} className={`${styles.check} ${styles.row}`}>
    <span className={styles.words}>{children}</span>
    <Box isIndeterminate={props.isIndeterminate} />
  </Checkbox>
)
