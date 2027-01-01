import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import { ComparedText, Markdown, useComparison } from '@components/markdown'
import { type ChangeOfVersion, type ChangesOfVersion, undoHunk } from '@records/version'
import styles from './comments.module.css'

export interface ChangedPartProps {
  readonly of: ChangesOfVersion
  readonly change: ChangeOfVersion
  /** What the document says now, as far as it is known. */
  readonly now?: string
  /** Writes what the document says once the change is undone. */
  readonly onWrite: (text: string) => void
}

/** One change of a version, and the way to undo it alone. */
export const ChangedPart: FC<ChangedPartProps> = ({ of: { was, is }, change, now, onWrite }) => {
  const comparison = useComparison(change.was, change.is)
  const [isAsked, setAsked] = useState(false)
  const undone = now === undefined ? undefined : undoHunk(was, is, change.hunk, now)
  const isEdited = undone?.is === 'edited'
  return (
    <div className={styles.changed}>
      <div className={styles.small}>
        {comparison !== 'waiting' && comparison !== 'refused' && <ComparedText comparison={comparison} />}
      </div>
      {undone?.is === 'undone' && <p className={styles.quiet}>You undid this.</p>}
      {undone && undone.is !== 'undone' && !isAsked && (
        <Button kind="quiet" icon="undo" onPress={() => (isEdited ? setAsked(true) : onWrite(undone.text))}>
          Undo this change
        </Button>
      )}
      {isEdited && isAsked && (
        <div role="group" aria-label="You edited this too" className={styles.edited}>
          <p className={styles.name}>You edited this too</p>
          <p className={styles.quiet}>It says now</p>
          <div className={styles.small}>{undone.now ? <Markdown text={undone.now} level={3} /> : 'Nothing'}</div>
          <p className={styles.quiet}>It said before the change</p>
          <div className={styles.small}>{undone.before ? <Markdown text={undone.before} level={3} /> : 'Nothing'}</div>
          <div className={styles.choice}>
            <Button onPress={() => setAsked(false)}>Keep it</Button>
            <Button
              onPress={() => {
                setAsked(false)
                onWrite(undone.text)
              }}
            >
              Use what it said before
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
