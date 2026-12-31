import { type FC, useRef, useState } from 'react'
import { Input, TextField } from 'react-aria-components'

import styles from './board-view.module.css'

export interface ColumnNameProps {
  readonly name: string
  readonly isFirst: boolean
  readonly onRename: (name: string) => void
  /** Called when the person is done with all of them. */
  readonly onEnd: () => void
}

/** The name of a column to write. It is kept when the person goes on, and one that is cleared stays as it was. */
export const ColumnName: FC<ColumnNameProps> = ({ name, isFirst, onRename, onEnd }) => {
  const [typed, setTyped] = useState(name)
  const isGivenUp = useRef(false)
  const keep = () => {
    const next = typed.trim()
    if (!isGivenUp.current && next && next !== name) {
      onRename(next)
    } else {
      setTyped(name)
    }
  }
  return (
    <TextField
      aria-label={`Name of the column “${name}”`}
      value={typed}
      onChange={setTyped}
      maxLength={40}
      autoFocus={isFirst}
      className={styles.renaming}
      onBlur={keep}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) {
          return
        }
        isGivenUp.current = event.key === 'Escape'
        if (!isGivenUp.current) {
          keep()
        }
        isGivenUp.current = true
        onEnd()
      }}
    >
      <Input className={styles.renamed} />
    </TextField>
  )
}
