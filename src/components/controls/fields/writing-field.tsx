import { type FC, type KeyboardEvent, useState } from 'react'
import { TextArea, TextField } from 'react-aria-components'

import styles from './writing-field.module.css'

export interface WritingFieldProps {
  /** Names the field to assistive technology. */
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
  readonly maxLength: number
  readonly placeholder?: string
  readonly autoFocus?: boolean
  /** Whether it holds one line, which wraps when it is long and has no Return in it. */
  readonly isLine?: boolean
  readonly onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

/** What a text cannot hold, and a paste can bring: control characters but line ends and tabs. */
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g

/**
 * A part of a page that is written where it is read, without signs of Markdown. It has the type of what is around it, no
 * box of its own, and the height of its text.
 */
export const WritingField: FC<WritingFieldProps> = ({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  autoFocus,
  isLine = false,
  onKeyDown
}) => {
  const [hadFocus] = useState(autoFocus)
  return (
    <TextField
      value={value}
      onChange={(typed) => {
        const text = typed.replace(controls, '')
        onChange(isLine ? text.replace(/\n+/g, ' ') : text)
      }}
      maxLength={maxLength}
      autoFocus={hadFocus}
      aria-label={label}
      className={styles.field}
      // The copy of the text gives the field its height, so that nothing around it moves while it is measured.
      data-text={`${value || (placeholder ?? '')}\n`}
    >
      <TextArea
        rows={1}
        className={styles.input}
        placeholder={placeholder}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          // Return also ends a word that an input method is composing.
          if (isLine && event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
          }
        }}
      />
    </TextField>
  )
}
