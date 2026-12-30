import type { FC, ReactNode } from 'react'
import { Switch } from 'react-aria-components'

import styles from './access.module.css'

interface AccessSwitchProps {
  readonly isOn: boolean
  readonly isDisabled: boolean
  readonly onChange: (isOn: boolean) => void
  /** What it says that it turns on. */
  readonly children: ReactNode
}

/** Whether AI apps on this Mac can connect. */
export const AccessSwitch: FC<AccessSwitchProps> = ({ isOn, isDisabled, onChange, children }) => (
  <Switch className={styles.switch} isSelected={isOn} isDisabled={isDisabled} onChange={onChange}>
    {children}
    <span className={styles.track}>
      <span className={styles.knob} />
    </span>
  </Switch>
)
