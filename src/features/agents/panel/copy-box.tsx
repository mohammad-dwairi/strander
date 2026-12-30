import { type FC, useRef, useState } from 'react'

import { copyText } from '@components/clipboard'
import { IconButton } from '@components/controls'
import styles from './panel.module.css'

interface CopyBoxProps {
  /** What the button does, for assistive technology. */
  readonly label: string
  readonly text: string
  readonly isCode?: boolean
  readonly onCopied?: () => void
}

/** Words to paste somewhere else. */
export const CopyBox: FC<CopyBoxProps> = ({ label, text, isCode = false, onCopied }) => {
  const shown = useRef<HTMLElement>(null)
  const [isCopied, setCopied] = useState(false)
  return (
    <div data-code={isCode || undefined} className={styles.box}>
      {isCode ? (
        <code ref={shown} className={`selectable ${styles.words}`}>
          {text}
        </code>
      ) : (
        <span ref={shown} className={`selectable ${styles.words}`}>
          {text}
        </span>
      )}
      <IconButton
        icon={isCopied ? 'check' : 'copy'}
        label={isCopied ? 'Copied' : label}
        onPress={() => {
          if (copyText(text, shown.current!)) {
            setCopied(true)
            onCopied?.()
          }
        }}
      />
    </div>
  )
}
