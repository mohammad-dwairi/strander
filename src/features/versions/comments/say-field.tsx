import type { FC, ReactNode } from 'react'

import { Buttons, WritingField } from '@components/controls'
import styles from './comments.module.css'

export interface SayFieldProps {
  readonly label: string
  readonly text: string
  readonly onChange: (text: string) => void
  readonly autoFocus?: boolean
  /** ⌘Return sends it, as Return starts a line. */
  readonly onSend: () => void
  readonly children: ReactNode
}

/** Where the person says something, with what sends it below. */
export const SayField: FC<SayFieldProps> = ({ label, text, onChange, autoFocus, onSend, children }) => (
  <div className={styles.saying}>
    <div className={styles.field}>
      <WritingField
        label={label}
        value={text}
        onChange={onChange}
        maxLength={20_000}
        placeholder={label}
        autoFocus={autoFocus}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            onSend()
          }
        }}
      />
    </div>
    <Buttons>{children}</Buttons>
  </div>
)
