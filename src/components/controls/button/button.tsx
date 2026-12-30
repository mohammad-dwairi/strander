import type { FC } from 'react'
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components'

import { ThinLine } from '@components/motion'
import { Icon, type IconName } from '../icon'
import styles from './button.module.css'

export type OwnProps = Omit<AriaButtonProps, 'children' | 'className' | 'style'>

export interface ButtonProps extends OwnProps {
  /** One `primary` action per view or dialog; `danger` is for what cannot be undone; `quiet` stands within a text. */
  readonly kind?: 'primary' | 'secondary' | 'danger' | 'quiet'
  /** Whether it is the answer that a dialog came for. It alone is filled with its colour. */
  readonly isAnswer?: boolean
  readonly icon?: IconName
  /** The words name what happens: "Create project", never "OK". */
  readonly children: string
}

/** Starts an action. While `isPending`, it ignores presses. */
export const Button: FC<ButtonProps> = ({ kind = 'secondary', isAnswer, icon, children, ...props }) => (
  <AriaButton {...props} data-kind={kind} className={`${styles.button} ${isAnswer ? styles.answer : styles[kind]}`}>
    {icon && <Icon name={icon} />}
    {children}
    {props.isPending && <ThinLine />}
  </AriaButton>
)
