import { type FC, useRef } from 'react'

import { CopyButton } from '@components/controls'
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
      <CopyButton label={label} text={text} shown={shown} onCopied={onCopied} />
    </div>
  )
}
