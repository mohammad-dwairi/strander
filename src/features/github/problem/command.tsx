import { type FC, useRef } from 'react'

import { CopyButton } from '@components/controls'
import styles from '../github.module.css'

interface CommandProps {
  readonly text: string
}

/** Something to type in the terminal. Strander never types it there itself. */
export const Command: FC<CommandProps> = ({ text }) => {
  const shown = useRef<HTMLElement>(null)
  return (
    <div className={styles.command}>
      <code ref={shown}>{text}</code>
      <CopyButton label="Copy command" text={text} shown={shown} />
    </div>
  )
}
