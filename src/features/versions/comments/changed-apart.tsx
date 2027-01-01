import type { FC } from 'react'

import { Button } from '@components/controls'
import type { ChangesOfVersion } from '@records/version'
import { ChangedPart } from './changed-part'
import styles from './comments.module.css'

export interface ChangedApartProps {
  readonly of: ChangesOfVersion
  readonly now?: string
  readonly onWrite: (text: string) => void
  /** The person looked at them and leaves them. */
  readonly onFine: () => void
}

/** What an app changed although no comment asked for it. */
export const ChangedApart: FC<ChangedApartProps> = ({ of, now, onWrite, onFine }) => (
  <section aria-label="Changed without a comment" className={styles.apart}>
    <header className={styles.head}>
      <h3 className={styles.name}>Changed without a comment</h3>
      <Button onPress={onFine}>Fine</Button>
    </header>
    {of.changes.map((change) => (
      <ChangedPart key={`${change.hunk.is.from} ${change.hunk.was.from}`} {...{ of, change, now, onWrite }} />
    ))}
  </section>
)
