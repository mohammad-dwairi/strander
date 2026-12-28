import { type FC, useState } from 'react'

import { WritingField } from '@components/controls'
import styles from './ticket-body.module.css'

interface LineTextProps {
  readonly label: string
  readonly text: string
  readonly maxLength: number
  readonly onKeep: (text: string) => Promise<boolean>
}

/** A line to write where it is read. It is kept when the person goes on, and one that is cleared stays as it was. */
export const LineText: FC<LineTextProps> = ({ label, text, maxLength, onKeep }) => {
  /** What is typed, or nothing while it is what the core has. */
  const [typed, setTyped] = useState<string>()
  const keep = async () => {
    const line = typed?.trim()
    if (!line || line === text || (await onKeep(line))) {
      setTyped(undefined)
    }
  }
  return (
    <div className={styles.text} onBlur={() => void keep()}>
      <WritingField
        label={label}
        isLine
        value={typed ?? text}
        onChange={setTyped}
        maxLength={maxLength}
        onKeyDown={({ key, nativeEvent, currentTarget }) => {
          if (key === 'Enter' && !nativeEvent.isComposing) {
            currentTarget.blur()
          }
        }}
      />
    </div>
  )
}
