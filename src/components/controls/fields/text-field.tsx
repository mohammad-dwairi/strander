import type { FC } from 'react'
import { TextField as AriaTextField, type TextFieldProps as AriaTextFieldProps } from 'react-aria-components'

import { type OwnProps, Parts } from './field-parts'
import styles from './fields.module.css'

export type TextFieldProps = OwnProps & Omit<AriaTextFieldProps, 'children' | 'className' | 'style'>

interface LineFieldProps extends TextFieldProps {
  /** Whether typing replaces what is there, as for another name. */
  readonly isSelectedOnFocus?: boolean
}

/** One line of text. Its form shows a problem once the person submits. */
export const TextField: FC<LineFieldProps> = ({
  label,
  isOptional,
  help,
  placeholder,
  isSelectedOnFocus,
  ...props
}) => (
  <AriaTextField
    {...props}
    className={styles.field}
    onFocus={({ target }) => {
      if (isSelectedOnFocus) {
        target.select()
      }
    }}
  >
    <Parts label={label} isOptional={isOptional} help={help} placeholder={placeholder} />
  </AriaTextField>
)
