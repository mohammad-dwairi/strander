import type { FC } from 'react'

import { LargeIcon, type LargeIconName } from '@components/controls'
import styles from './stripe-switch.module.css'

export interface StripeSwitchProps {
  readonly name: string
  readonly icon: LargeIconName
  /** Whether what it shows is there. */
  readonly isOn: boolean
  readonly onPress: () => void
  /** What goes on there, which a dot tells. */
  readonly news?: string
  /** At the lower end of the strip, for what is at the bottom of the window. */
  readonly isAtEnd?: boolean
}

/** Shows or hides a panel, from the strip at a side of the window. */
export const StripeSwitch: FC<StripeSwitchProps> = ({ name, icon, isOn, onPress, news, isAtEnd = false }) => (
  <button
    type="button"
    aria-label={news ? `${name}, ${news}` : name}
    aria-pressed={isOn}
    className={styles.switch}
    data-news={news !== undefined || undefined}
    data-at={isAtEnd ? 'end' : undefined}
    onClick={onPress}
  >
    <LargeIcon name={icon} />
  </button>
)
