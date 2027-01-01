import { type FC, useRef } from 'react'

import { CopyButton } from '@components/controls'
import styles from './comments.module.css'

export interface TellSessionProps {
  readonly title: string
}

/** What the person can say to their AI app, which hears of no comment by itself. */
export const TellSession: FC<TellSessionProps> = ({ title }) => {
  const shown = useRef<HTMLSpanElement>(null)
  const sentence = `Look at my comments on “${title}” in Strander.`
  return (
    <section aria-label="Tell your AI session" className={styles.tell}>
      <h3 className={styles.name}>Tell your AI session to look</h3>
      <p className={styles.quiet}>It doesn’t notice comments by itself.</p>
      <p className={styles.sentence}>
        <span ref={shown} className="selectable">
          {sentence}
        </span>
        <CopyButton label="Copy the sentence" text={sentence} shown={shown} />
      </p>
    </section>
  )
}
