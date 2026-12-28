import { type FC, useRef, useState } from 'react'

import { copyText } from '@components/clipboard'
import { IconButton } from '@components/controls'
import styles from '../github.module.css'

interface CommandProps {
  readonly text: string
}

/** Something to type in the terminal. Strander never types it there itself. */
export const Command: FC<CommandProps> = ({ text }) => {
  const shown = useRef<HTMLElement>(null)
  const [isCopied, setCopied] = useState(false)
  return (
    <div className={styles.command}>
      <code ref={shown}>{text}</code>
      <IconButton
        icon={isCopied ? 'check' : 'copy'}
        label={isCopied ? 'Copied' : 'Copy command'}
        onPress={() => setCopied(copyText(text, shown.current!))}
      />
    </div>
  )
}
