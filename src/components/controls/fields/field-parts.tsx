import type { FC } from 'react'
import { FieldError, Input, Label, Text, TextArea as AriaTextArea } from 'react-aria-components'

import styles from './fields.module.css'

export interface OwnProps {
  readonly label: string
  /** Whether it can be left empty, which stands quietly beside its name. */
  readonly isOptional?: boolean
  readonly help?: string
  readonly placeholder?: string
}

export const Parts: FC<OwnProps & { readonly rows?: number }> = ({ label, isOptional, help, placeholder, rows }) => (
  <>
    <Label className={styles.label}>
      {label} {isOptional && <span className={styles.optional}>(optional)</span>}
    </Label>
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
