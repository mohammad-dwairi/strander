import type { FC } from 'react'
import { Checkbox } from 'react-aria-components'

import { Box } from './box'
import styles from './check.module.css'

interface CheckProps {
  readonly label: string
  /** Whether the label stands beside it. Without it, only assistive technology says it. */
  readonly isLabelShown?: boolean
  readonly isSelected: boolean
  readonly isIndeterminate?: boolean
  readonly isDisabled?: boolean
  readonly onChange: (isSelected: boolean) => void
}

/** A box to tick. */
export const Check: FC<CheckProps> = ({ label, isLabelShown, ...props }) => (
  <Checkbox {...props} aria-label={isLabelShown ? undefined : label} className={styles.check}>
    <Box isIndeterminate={props.isIndeterminate} />
    {isLabelShown && label}
  </Checkbox>
)
