import type { FC, ReactNode } from 'react'
import { Switch } from 'react-aria-components'

import styles from './toggle.module.css'

interface ToggleProps {
  /** What it turns on, for assistive technology, where the words beside it do not say it alone. */
  readonly label?: string
  readonly isOn: boolean
  readonly isDisabled?: boolean
  readonly onChange: (isOn: boolean) => void
  /** What stands beside it. */
  readonly children?: ReactNode
}

/** Turns something on that holds at once. */
export const Toggle: FC<ToggleProps> = ({ label, isOn, isDisabled, onChange, children }) => (
  <Switch aria-label={label} className={styles.toggle} isSelected={isOn} isDisabled={isDisabled} onChange={onChange}>
    {children}
    <span className={styles.track}>
      <span className={styles.knob} />
    </span>
  </Switch>
)
