import type { FC } from 'react'
import { ToggleButton } from 'react-aria-components'

import { Icon, type IconName } from '@components/controls'
import { type ActionId, shownKeys } from '@components/keymap'
import styles from '../editor.module.css'

interface ToolProps {
  readonly name: string
  readonly icon: IconName
  /** Whether its name always stands beside its icon. */
  readonly isNamed?: boolean
  /** The action that does the same by keys. */
  readonly keysOf?: ActionId
  readonly isOn: boolean
  readonly isDisabled?: boolean
  readonly onPress: () => void
}

/** A button for the words that are selected, which stay so. It says its name while the pointer is on it. */
export const Tool: FC<ToolProps> = ({ name, icon, isNamed, keysOf, isOn, isDisabled, onPress }) => (
  <ToggleButton
    aria-label={name}
    preventFocusOnPress
    isDisabled={isDisabled}
    isSelected={isOn}
    onChange={onPress}
    data-named={isNamed || undefined}
    className={styles.format}
  >
    <Icon name={icon} />
    {isNamed ? (
      name
    ) : (
      <span aria-hidden className={styles.tip}>
        {name}
        {keysOf && (
          <>
            {' '}
            <kbd>{shownKeys(keysOf)}</kbd>
          </>
        )}
      </span>
    )}
  </ToggleButton>
)
