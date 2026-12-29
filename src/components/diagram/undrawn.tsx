import type { FC } from 'react'

import styles from './sequence/sequence.module.css'

interface UndrawnProps {
  readonly text: string
  readonly reason?: string
}

/** A text as it was written, with the reason why it is not drawn. */
export const Undrawn: FC<UndrawnProps> = ({ text, reason }) => (
  <>
    <pre>
      <code>{text}</code>
    </pre>
    {reason && <p className={styles.reason}>{reason}</p>}
  </>
)
