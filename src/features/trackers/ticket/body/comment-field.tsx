import type { FC, ReactNode } from 'react'

import { Buttons, WritingField } from '@components/controls'
import { MOST_COMMENT } from './limits'
import styles from './ticket-body.module.css'

interface CommentFieldProps {
  readonly label: string
  readonly text: string
  readonly onChange: (text: string) => void
  readonly autoFocus?: boolean
  /** ⌘Return sends it, as Return starts a line. */
  readonly onSend: () => void
  readonly children: ReactNode
}

export const CommentField: FC<CommentFieldProps> = ({ label, text, onChange, autoFocus, onSend, children }) => (
  <div className={styles.saying}>
    <div className={styles.field}>
      <WritingField
        label={label}
        value={text}
        onChange={onChange}
        maxLength={MOST_COMMENT}
        placeholder={label}
        autoFocus={autoFocus}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) {
            return
          }
          event.preventDefault()
          onSend()
        }}
      />
    </div>
    {children && <Buttons>{children}</Buttons>}
  </div>
)
