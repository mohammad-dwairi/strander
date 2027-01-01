import { type FC, useState } from 'react'

import { Banner, Button, TextField } from '@components/controls'
import { Nothing } from '@components/nothing'
import { Panel } from '@components/panel'
import type { CommandError } from '@ipc/types/command-error'
import type { Versions } from '@ipc/types/versions'
import { errorWords } from '@records/words'
import { VersionRow } from './version-row'
import styles from './versions-panel.module.css'

export interface VersionsPanelProps {
  /** Nothing until they are read. */
  readonly list?: Versions
  /** Why they could not be read, or why what was pressed failed. */
  readonly error: CommandError | null
  readonly onRetry?: () => void
  readonly now: Date
  /** The version that has the page. */
  readonly openNumber?: number
  readonly isBusy: boolean
  /** Saves what the document says as a version, and says whether it did. */
  readonly onSave: (name: string, done: () => void) => void
  readonly onOpen: (number: number) => void
  readonly onHide: () => void
}

/** The versions of the document on screen, and the way to make what it says now another one. */
export const VersionsPanel: FC<VersionsPanelProps> = ({
  list,
  error,
  onRetry,
  now,
  openNumber,
  isBusy,
  onSave,
  onOpen,
  onHide
}) => {
  const [name, setName] = useState('')
  const last = list?.versions.at(0)
  return (
    <Panel label="Versions" side="right" property="--width-versions" hide={{ label: 'Hide versions', onPress: onHide }}>
      <div className={styles.content}>
        {error && <Banner onRetry={onRetry}>{errorWords(error)}</Banner>}
        {list && !last && (
          <Nothing title="No versions yet">
            A version keeps what the document says at a moment. You can look at it later, compare it and go back to it.
          </Nothing>
        )}
        {list?.isTypedSince && (
          <form
            className={styles.typed}
            onSubmit={(event) => {
              event.preventDefault()
              onSave(name, () => setName(''))
            }}
          >
            {last && (
              <div>
                <h3 className={styles.title}>{`You typed since version ${last.number}`}</h3>
                <p className={styles.about}>It is saved. Make it a version when it matters.</p>
              </div>
            )}
            <TextField label="Name" isOptional maxLength={120} value={name} onChange={setName} />
            <Button type="submit" kind="primary" isPending={isBusy}>
              Save version
            </Button>
          </form>
        )}
        {last && (
          <ul aria-label="Versions" className={styles.list}>
            {list?.versions.map((version) => (
              <li key={version.number}>
                <VersionRow
                  version={version}
                  now={now}
                  isOpen={version.number === openNumber}
                  onOpen={() => onOpen(version.number)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className={styles.footer}>Versions stay as long as the document does.</footer>
    </Panel>
  )
}
