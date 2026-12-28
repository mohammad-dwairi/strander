import type { FC } from 'react'
import { FieldError, Input, Label, Text, TextArea as AriaTextArea } from 'react-aria-components'

import styles from './fields.module.css'
import type { TextFieldProps } from './text-field'

export interface OwnProps {
  readonly label: string
  readonly help?: string
  readonly placeholder?: string
}

export const Parts: FC<OwnProps & { readonly rows?: number }> = ({ label, help, placeholder, rows }) => (
  <>
    <Label className={styles.label}>{label}</Label>
    {rows ? (
      <AriaTextArea className={`${styles.input} ${styles.area}`} placeholder={placeholder} rows={rows} />
    ) : (
      <Input className={styles.input} placeholder={placeholder} />
    )}
    {help && (
      <Text slot="description" className={styles.help}>
        {help}
      </Text>
    )}
    <FieldError className={styles.problem} />
  </>
)

export interface LineFieldProps extends TextFieldProps {
  /** Whether typing replaces what is there, as for another name. */
  readonly isSelectedOnFocus?: boolean
}
