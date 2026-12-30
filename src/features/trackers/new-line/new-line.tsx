import { type FC, useId, useRef, useState } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './new-line.module.css'

/** What a line cannot hold, and a paste can bring. */
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u001f\u007f-\u009f]+/g

export interface NewLineProps {
  /** What the field makes: "Add an item". */
  readonly label: string
  readonly placeholder: string
  readonly maxLength: number
  /** Whether the field is there, for one that a button elsewhere opens too. */
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** Makes one of the line. What could not be made is there to try again. */
  readonly onAdd: (line: string) => Promise<boolean>
}

/** A button that becomes a field for as many lines as the person has: Return makes one, and leaves room for the next. */
export const NewLine: FC<NewLineProps> = ({ label, placeholder, maxLength, isOpen, onOpenChange, onAdd }) => {
  const [text, setText] = useState('')
  const hint = useId()
  const isLeft = useRef(false)
  const add = async () => {
    const line = text.trim()
    if (!line) {
      return true
    }
    setText('')
    const isMade = await onAdd(line)
    if (!isMade) {
      setText((typed) => typed || line)
    }
    return isMade
  }
  const close = () => {
    isLeft.current = true
    setText('')
    onOpenChange(false)
  }
  if (!isOpen) {
    return (
      <Button className={styles.button} onPress={() => onOpenChange(true)}>
        <Icon name="plus" />
        {label}
      </Button>
    )
  }
  return (
    <div>
      <input
        aria-label={label}
        aria-describedby={hint}
        placeholder={placeholder}
        value={text}
        maxLength={maxLength}
        // The person asked for the field to write in it.
        autoFocus
        className={styles.field}
        onFocus={() => (isLeft.current = false)}
        onChange={({ target }) => setText(target.value.replace(controls, ' '))}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) {
            return
          }
          if (event.key === 'Enter') {
            event.preventDefault()
            void add()
          }
          if (event.key === 'Escape') {
            event.stopPropagation()
            close()
          }
        }}
        onBlur={() => {
          // What is typed is kept, wherever the person goes on.
          if (!isLeft.current) {
            void add().then((isMade) => isMade && onOpenChange(false))
          }
        }}
      />
      <p id={hint} className={styles.hint}>
        Return adds it, Esc closes
      </p>
    </div>
  )
}
