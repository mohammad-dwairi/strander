import type { FC, ReactNode } from 'react'
import { Switch } from 'react-aria-components'

import styles from './access.module.css'

interface AccessSwitchProps {
  /** What it turns on, for assistive technology, where the words beside it do not say it alone. */
  readonly label?: string
  readonly isSmall?: boolean
  readonly isOn: boolean
  readonly isDisabled: boolean
  readonly onChange: (isOn: boolean) => void
  /** What stands beside it. */
  readonly children?: ReactNode
}

/** Turns on something that AI apps may do. */
export const AccessSwitch: FC<AccessSwitchProps> = ({
  label,
  isSmall = false,
  isOn,
  isDisabled,
  onChange,
  children
}) => (
  <Switch
    aria-label={label}
    className={isSmall ? `${styles.switch} ${styles.small}` : styles.switch}
    isSelected={isOn}
    isDisabled={isDisabled}
    onChange={onChange}
  >
    {children}
    <span className={styles.track}>
      <span className={styles.knob} />
    </span>
  </Switch>
)
