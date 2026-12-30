import type { FC } from 'react'
import { Button as AriaButton, Tooltip, TooltipTrigger } from 'react-aria-components'

import { type ActionId, useShownKeys } from '@components/keymap'
import { ThinLine } from '@components/motion'
import hintStyles from '../hint/hint.module.css'
import { Icon, type IconName, LargeIcon, type LargeIconName } from '../icon'
import type { OwnProps } from './button'
import styles from './button.module.css'

interface CommonProps extends OwnProps {
  /** Names the action, for the tooltip and for assistive technology. */
  readonly label: string
  /** What it does that to, for assistive technology alone, where many rows have the same button. */
  readonly of?: string
  /** What does the same by keys, which the person can change. */
  readonly keysOf?: ActionId
  /** Keys that do the same and stay as they are, such as "⌘Z". */
  readonly fixedKeys?: string
  /** How many there are, beside the icon. The label says it too. */
  readonly count?: number
}

/** `isLarge` is for the bars around the panels alone. */
export type IconButtonProps = CommonProps &
  ({ readonly icon: IconName; readonly isLarge?: false } | { readonly icon: LargeIconName; readonly isLarge: true })

/** An action drawn as an icon alone, which a tooltip names. */
export const IconButton: FC<IconButtonProps> = ({ label, of, keysOf, fixedKeys, count, icon, isLarge, ...props }) => {
  const keys = useShownKeys(keysOf) ?? fixedKeys
  return (
    <TooltipTrigger>
      <AriaButton {...props} aria-label={of ? `${label}: ${of}` : label} data-large={isLarge} className={styles.icon}>
        {isLarge ? <LargeIcon name={icon} /> : <Icon name={icon} />}
        {count !== undefined && <span className={styles.count}>{count}</span>}
        {props.isPending && <ThinLine />}
      </AriaButton>
      <Tooltip className={hintStyles.name}>
        {label}
        {keys && <kbd className={styles.keys}>{keys}</kbd>}
      </Tooltip>
    </TooltipTrigger>
  )
}
