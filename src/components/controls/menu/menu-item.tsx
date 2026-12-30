import type { FC, ReactNode } from 'react'
import {
  Keyboard,
  MenuItem as AriaMenuItem,
  type MenuItemProps as AriaMenuItemProps,
  Text
} from 'react-aria-components'

import { type ActionId, useShownKeys } from '@components/keymap'
import { Icon } from '../icon'
import styles from './menu.module.css'

export interface MenuItemProps extends Pick<AriaMenuItemProps, 'id' | 'isDisabled' | 'onAction'> {
  readonly icon?: ReactNode
  readonly name: string
  /** Whether it is the one that is open. */
  readonly isCurrent?: boolean
  /** Whether it deletes something, which is said in red. It is the last one of its menu. */
  readonly isDanger?: boolean
  /** What does the same by keys, which the person can change. */
  readonly keysOf?: ActionId
  /** Keys that do the same and stay as they are, such as "⌘Z". */
  readonly fixedKeys?: string
  /** What else tells it from the others, such as the date of a day. */
  readonly detail?: string
  /** What it is, in a few words, where a menu has things that a person may not know. */
  readonly about?: string
  /** Whether the menu stays open after a press, because the item itself says what came of it. */
  readonly keepsOpen?: boolean
}

export const MenuItem: FC<MenuItemProps> = ({
  icon,
  name,
  isCurrent,
  isDanger,
  keysOf,
  fixedKeys,
  detail,
  about,
  keepsOpen,
  ...props
}) => {
  const keys = useShownKeys(keysOf) ?? fixedKeys
  return (
    <AriaMenuItem
      {...props}
      shouldCloseOnSelect={!keepsOpen}
      textValue={name}
      data-danger={isDanger}
      className={styles.item}
    >
      {icon}
      <Text slot="label" className={styles.name}>
        {name}
      </Text>
      {about && (
        <Text slot="description" className={styles.about}>
          {about}
        </Text>
      )}
      {isCurrent && (
        <span className={styles.end}>
          <Icon name="check" />
        </span>
      )}
      {detail && (
        <Text slot="description" className={`${styles.end} ${styles.detail}`}>
          {detail}
        </Text>
      )}
      {keys && <Keyboard className={styles.end}>{keys}</Keyboard>}
    </AriaMenuItem>
  )
}
