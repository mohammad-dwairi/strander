import type { FC } from 'react'
import { TextField as AriaTextField } from 'react-aria-components'

import { Parts } from './field-parts'
import styles from './fields.module.css'
import type { TextFieldProps } from './text-field'

/** Text of as many lines as the person likes. Return starts a line, so it does not submit the form. */
export const TextArea: FC<TextFieldProps & { readonly rows?: number }> = ({
  label,
  isOptional,
  help,
  placeholder,
  rows = 5,
  ...props
}) => (
  <AriaTextField {...props} className={styles.field}>
    <Parts label={label} isOptional={isOptional} help={help} placeholder={placeholder} rows={rows} />
  </AriaTextField>
)
